import { describe, expect, it, vi } from 'vitest'
import {
  DriveAuthError,
  DriveError,
  DriveNotFoundError,
  DriveOfflineError,
  DriveRateLimitError,
  createHttpDriveClient,
} from './drive-client'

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
})
