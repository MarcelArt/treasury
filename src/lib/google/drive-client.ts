/** The Google account as Drive `about.get` reports it. `permissionId` is the stable account key. */
export interface DriveUser {
  permissionId: string
  displayName: string
  emailAddress?: string
  photoLink?: string
}

export interface DriveClient {
  getAbout(): Promise<DriveUser>
  // Step 13 adds the file operations.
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
  }
}
