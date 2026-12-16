import { describe, expect, it, vi } from 'vitest'
import {
  DriveAuthError,
  DriveError,
  DriveNotFoundError,
  DriveOfflineError,
  DriveRateLimitError,
  createHttpDriveClient,
} from './drive-client'

const FILE = { id: 'f1', version: '7', createdTime: '2026-01-01T00:00:00.000Z', modifiedTime: '2026-01-02T00:00:00.000Z' }

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function clientAnswering(response: Response | (() => Promise<Response>), token: string | null = 't1') {
  const fetchImpl = vi.fn<typeof fetch>(async () => (typeof response === 'function' ? response() : response))
  return { drive: createHttpDriveClient(() => token, fetchImpl), fetchImpl }
}

describe('createHttpDriveClient', () => {
  it('getAbout sends the bearer token, asks for the user fields and returns the user', async () => {
    const user = { permissionId: 'p1', displayName: 'Ani', emailAddress: 'ani@example.com', photoLink: 'https://x/p.png' }
    const { drive, fetchImpl } = clientAnswering(json(200, { user }))

    await expect(drive.getAbout()).resolves.toEqual(user)

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toContain('https://www.googleapis.com/drive/v3/about?')
    expect(String(url)).toContain('fields=user(')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer t1')
  })

  it('maps 401 to DriveAuthError', async () => {
    const { drive } = clientAnswering(json(401, { error: { code: 401, message: 'Invalid Credentials' } }))
    const error = await drive.getAbout().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(DriveAuthError)
    expect(error).toMatchObject({ status: 401, message: 'Invalid Credentials' })
  })

  it('maps a 403 with a rate-limit reason to DriveRateLimitError', async () => {
    const { drive } = clientAnswering(json(403, { error: { errors: [{ reason: 'userRateLimitExceeded' }] } }))
    await expect(drive.getAbout()).rejects.toBeInstanceOf(DriveRateLimitError)
  })

  it('maps 429 to DriveRateLimitError and 404 to DriveNotFoundError', async () => {
    await expect(clientAnswering(new Response('', { status: 429 })).drive.getAbout()).rejects.toBeInstanceOf(
      DriveRateLimitError,
    )
    await expect(clientAnswering(json(404, {})).drive.getAbout()).rejects.toBeInstanceOf(DriveNotFoundError)
  })

  it('maps any other 403 or 500 to a plain DriveError', async () => {
    for (const res of [json(403, { error: { errors: [{ reason: 'insufficientPermissions' }] } }), json(500, {})]) {
      const error = await clientAnswering(res).drive.getAbout().catch((e: unknown) => e)
      expect(error).toBeInstanceOf(DriveError)
      expect(error).not.toBeInstanceOf(DriveRateLimitError)
      expect(error).not.toBeInstanceOf(DriveAuthError)
    }
  })

  it('maps a fetch TypeError to DriveOfflineError', async () => {
    const { drive } = clientAnswering(() => Promise.reject(new TypeError('Failed to fetch')))
    await expect(drive.getAbout()).rejects.toBeInstanceOf(DriveOfflineError)
  })

  it('does not call fetch while the device is offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const { drive, fetchImpl } = clientAnswering(json(200, {}))
    await expect(drive.getAbout()).rejects.toBeInstanceOf(DriveOfflineError)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('throws DriveAuthError without a token, before any request', async () => {
    const { drive, fetchImpl } = clientAnswering(json(200, {}), null)
    await expect(drive.getAbout()).rejects.toBeInstanceOf(DriveAuthError)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('findByRole searches by appProperties, skips trashed files, asks for the version fields and returns oldest first', async () => {
    const newer = { ...FILE, id: 'f2', createdTime: '2026-02-01T00:00:00.000Z' }
    const { drive, fetchImpl } = clientAnswering(json(200, { files: [newer, FILE] }))

    await expect(drive.findByRole('ledger')).resolves.toEqual([FILE, newer])

    const url = new URL(String(fetchImpl.mock.calls[0][0]))
    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/drive/v3/files')
    expect(url.searchParams.get('q')).toBe("appProperties has { key='treasuryRole' and value='ledger' } and trashed = false")
    expect(url.searchParams.get('fields')).toBe('files(id,version,createdTime,modifiedTime)')
  })

  it('createFolder posts the .treasury folder with its role tag', async () => {
    const { drive, fetchImpl } = clientAnswering(json(200, FILE))

    await expect(drive.createFolder()).resolves.toEqual(FILE)

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toMatch(/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\?fields=/)
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({
      name: '.treasury',
      mimeType: 'application/vnd.google-apps.folder',
      appProperties: { treasuryRole: 'folder' },
    })
  })

  it('createLedgerFile uploads multipart metadata and content into the folder', async () => {
    const { drive, fetchImpl } = clientAnswering(json(200, FILE))

    await drive.createLedgerFile('folder-1', '{"format":"treasury-ledger"}')

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toContain('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart')
    expect(init?.method).toBe('POST')
    const contentType = new Headers(init?.headers).get('Content-Type') ?? ''
    const boundary = /^multipart\/related; boundary=(treasury-[\w-]+)$/.exec(contentType)?.[1]
    expect(boundary).toBeDefined()
    const parts = String(init?.body).split(`--${boundary}`)
    expect(parts).toHaveLength(4) // preamble, metadata, content, closing "--"
    expect(parts[3]).toBe('--')
    const metadata = JSON.parse(parts[1].split('\r\n\r\n')[1])
    expect(metadata).toEqual({
      name: 'treasury-data.json',
      mimeType: 'application/json',
      parents: ['folder-1'],
      appProperties: { treasuryRole: 'ledger' },
    })
    expect(parts[2]).toBe('\r\nContent-Type: application/json\r\n\r\n{"format":"treasury-ledger"}\r\n')
  })

  it('updateLedgerFile patches the content only', async () => {
    const { drive, fetchImpl } = clientAnswering(json(200, { ...FILE, version: '8' }))

    await expect(drive.updateLedgerFile('f1', '{}')).resolves.toMatchObject({ version: '8' })

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toContain('https://www.googleapis.com/upload/drive/v3/files/f1?uploadType=media')
    expect(init?.method).toBe('PATCH')
    expect(init?.body).toBe('{}')
  })

  it('downloadFile reads the content as text', async () => {
    const { drive, fetchImpl } = clientAnswering(new Response('{"a":1}', { status: 200 }))

    await expect(drive.downloadFile('f1')).resolves.toBe('{"a":1}')
    expect(String(fetchImpl.mock.calls[0][0])).toBe('https://www.googleapis.com/drive/v3/files/f1?alt=media')
  })

  it('getFileInfo reports whether the file is trashed, and a missing file is DriveNotFoundError', async () => {
    const { drive } = clientAnswering(json(200, { ...FILE, trashed: true }))
    await expect(drive.getFileInfo('f1')).resolves.toEqual({ ...FILE, trashed: true })

    await expect(clientAnswering(json(404, {})).drive.getFileInfo('gone')).rejects.toBeInstanceOf(DriveNotFoundError)
  })
})
