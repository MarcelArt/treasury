/** The Google account as Drive `about.get` reports it. `permissionId` is the stable account key. */
export interface DriveUser {
  permissionId: string
  displayName: string
  emailAddress?: string
  photoLink?: string
}

export const LEDGER_FILE_NAME = 'treasury-data.json'
export const FOLDER_NAME = '.treasury'
export const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder'

/** What each Treasury file carries in `appProperties.treasuryRole`; files are found by it, never by name. */
export type DriveRole = 'folder' | 'ledger'

export interface DriveFileInfo {
  id: string
  /** Increases with every change to the file, as a decimal string. */
  version: string
  createdTime: string
  modifiedTime: string
}

/**
 * Drive v3, limited to what Treasury needs. With the `drive.file` scope the
 * app only ever sees the files it created itself.
 */
export interface DriveClient {
  getAbout(): Promise<DriveUser>
  /** The untrashed files tagged with `role`, oldest first. */
  findByRole(role: DriveRole): Promise<DriveFileInfo[]>
  /** Creates `.treasury` at the top of My Drive. */
  createFolder(): Promise<DriveFileInfo>
  /** Creates `treasury-data.json` inside `folderId`. */
  createLedgerFile(folderId: string, body: string): Promise<DriveFileInfo>
  /** Replaces the file's content; name, folder and tags stay. */
  updateLedgerFile(fileId: string, body: string): Promise<DriveFileInfo>
  downloadFile(fileId: string): Promise<string>
  getFileInfo(fileId: string): Promise<DriveFileInfo & { trashed: boolean }>
}

export class DriveError extends Error {
  override name = 'DriveError'
  constructor(
    message: string,
    /** HTTP status, when Drive answered. */
    public status?: number,
  ) {
    super(message)
  }
}
/** 401, or no access token: the person needs to reconnect. */
export class DriveAuthError extends DriveError {
  override name = 'DriveAuthError'
}
/** 429, or 403 with reason `rateLimitExceeded` / `userRateLimitExceeded`. */
export class DriveRateLimitError extends DriveError {
  override name = 'DriveRateLimitError'
}
export class DriveNotFoundError extends DriveError {
  override name = 'DriveNotFoundError'
}
/** The request never reached Drive. */
export class DriveOfflineError extends DriveError {
  override name = 'DriveOfflineError'
}

const DRIVE_API = 'https://www.googleapis.com/drive/v3'
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3'
/** Drive returns only id, name and mimeType unless asked for more. */
const FILE_FIELDS = 'id,version,createdTime,modifiedTime'
const RATE_LIMIT_REASONS = new Set(['rateLimitExceeded', 'userRateLimitExceeded'])

interface DriveErrorBody {
  error?: { message?: string; errors?: { reason?: string }[] }
}

async function toDriveError(res: Response): Promise<DriveError> {
  let body: DriveErrorBody | null = null
  try {
    body = (await res.json()) as DriveErrorBody
  } catch {
    // Not JSON: the status decides alone.
  }
  const message = body?.error?.message ?? `Drive answered ${res.status}`
  const reasons = body?.error?.errors?.map((e) => e.reason) ?? []
  if (res.status === 401) return new DriveAuthError(message, res.status)
  if (res.status === 429 || (res.status === 403 && reasons.some((r) => r && RATE_LIMIT_REASONS.has(r)))) {
    return new DriveRateLimitError(message, res.status)
  }
  if (res.status === 404) return new DriveNotFoundError(message, res.status)
  return new DriveError(message, res.status)
}

function toFileInfo(raw: unknown): DriveFileInfo {
  const f = (raw ?? {}) as Record<string, unknown>
  if (typeof f.id !== 'string' || !f.id) throw new DriveError('Drive did not return a file id')
  return {
    id: f.id,
    version: typeof f.version === 'string' ? f.version : String(f.version ?? '0'),
    createdTime: typeof f.createdTime === 'string' ? f.createdTime : '',
    modifiedTime: typeof f.modifiedTime === 'string' ? f.modifiedTime : '',
  }
}

/** Oldest first, ties by id, so every device picks the same file. */
export function compareDriveFiles(a: DriveFileInfo, b: DriveFileInfo): number {
  const byTime = Date.parse(a.createdTime) - Date.parse(b.createdTime)
  if (byTime) return byTime
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/**
 * Drive v3 over `fetch`. Every request goes through `driveFetch`, which adds
 * the bearer token and turns failures into the typed errors above.
 */
export function createHttpDriveClient(
  getAccessToken: () => string | null,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): DriveClient {
  async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const token = getAccessToken()
    if (!token) throw new DriveAuthError('No access token')
    if (globalThis.navigator?.onLine === false) throw new DriveOfflineError('The device is offline')

    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${token}`)
    let res: Response
    try {
      res = await fetchImpl(url, { ...init, headers })
    } catch (e) {
      if (e instanceof TypeError) throw new DriveOfflineError(e.message)
      throw e
    }
    if (!res.ok) throw await toDriveError(res)
    return res
  }

  const fileUrl = (base: string, id: string, params: Record<string, string>) =>
    `${base}/files/${encodeURIComponent(id)}?${new URLSearchParams(params)}`

  return {
    async getAbout() {
      const res = await driveFetch(`${DRIVE_API}/about?fields=user(displayName,emailAddress,permissionId,photoLink)`)
      const body = (await res.json()) as { user?: Partial<DriveUser> }
      const user = body.user
      if (!user || typeof user.permissionId !== 'string' || !user.permissionId) {
        throw new DriveError('Drive did not return the account')
      }
      return {
        permissionId: user.permissionId,
        displayName: user.displayName ?? '',
        emailAddress: user.emailAddress,
        photoLink: user.photoLink,
      }
    },

    async findByRole(role) {
      const params = new URLSearchParams({
        q: `appProperties has { key='treasuryRole' and value='${role}' } and trashed = false`,
        spaces: 'drive',
        orderBy: 'createdTime',
        pageSize: '100',
        fields: `files(${FILE_FIELDS})`,
      })
      const res = await driveFetch(`${DRIVE_API}/files?${params}`, { cache: 'no-store' })
      const body = (await res.json()) as { files?: unknown[] }
      return (body.files ?? []).map(toFileInfo).sort(compareDriveFiles)
    },

    async createFolder() {
      const metadata = { name: FOLDER_NAME, mimeType: FOLDER_MIME_TYPE, appProperties: { treasuryRole: 'folder' } }
      const res = await driveFetch(`${DRIVE_API}/files?${new URLSearchParams({ fields: FILE_FIELDS })}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(metadata),
      })
      return toFileInfo(await res.json())
    },

    async createLedgerFile(folderId, content) {
      const metadata = {
        name: LEDGER_FILE_NAME,
        mimeType: 'application/json',
        parents: [folderId],
        appProperties: { treasuryRole: 'ledger' },
      }
      // multipart/related: the metadata part, then the content part (files up to 5 MB).
      const boundary = `treasury-${crypto.randomUUID()}`
      const body =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`
      const params = new URLSearchParams({ uploadType: 'multipart', fields: FILE_FIELDS })
      const res = await driveFetch(`${UPLOAD_API}/files?${params}`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      })
      return toFileInfo(await res.json())
    },

    async updateLedgerFile(fileId, content) {
      const res = await driveFetch(fileUrl(UPLOAD_API, fileId, { uploadType: 'media', fields: FILE_FIELDS }), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: content,
      })
      return toFileInfo(await res.json())
    },

    async downloadFile(fileId) {
      const res = await driveFetch(fileUrl(DRIVE_API, fileId, { alt: 'media' }), { cache: 'no-store' })
      return res.text()
    },

    async getFileInfo(fileId) {
      const res = await driveFetch(fileUrl(DRIVE_API, fileId, { fields: `${FILE_FIELDS},trashed` }), { cache: 'no-store' })
      const raw = (await res.json()) as { trashed?: unknown }
      return { ...toFileInfo(raw), trashed: raw.trashed === true }
    },
  }
}
