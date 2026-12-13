import { loadGis } from './gis'

/** The only scope Treasury asks for: the files it creates itself (ADR-0001). */
export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

export interface AccessToken {
  value: string
  /** Epoch ms. */
  expiresAt: number
}

export type AuthErrorCode =
  | 'popup_closed'
  | 'popup_blocked'
  | 'scope_denied'
  | 'offline'
  /** Reconnect returned a token for another Google account than the session's. */
  | 'wrong_account'
  | 'unknown'

export class AuthError extends Error {
  override name = 'AuthError'
  constructor(
    public code: AuthErrorCode,
    message?: string,
  ) {
    super(message ?? code)
  }
}

export interface AuthClient {
  /** Opens the Google popup. Call only from a click handler. */
  requestAccessToken(opts: { loginHint?: string; prompt?: '' | 'select_account' | 'consent' }): Promise<AccessToken>
  /** Best effort: resolves even when the token could not be revoked. */
  revoke(token: string): Promise<void>
  /**
   * Loads the Google library ahead of a click, so the popup opens while the
   * click still counts as a user gesture. Never throws.
   */
  preload(): void
}

/** The browser token flow: Google Identity Services `initTokenClient`, no secret, no refresh token. */
export function createGisAuthClient(clientId: string, now: () => number = Date.now): AuthClient {
  const load = () =>
    loadGis().catch((e: unknown) => {
      throw new AuthError('offline', e instanceof Error ? e.message : undefined)
    })

  return {
    async requestAccessToken({ loginHint, prompt = '' }) {
      await load()
      return new Promise<AccessToken>((resolve, reject) => {
        // A new client per request, so `login_hint` and `prompt` go in its config.
        const client = google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: DRIVE_FILE_SCOPE,
          prompt,
          login_hint: loginHint,
          callback: (resp) => {
            if (resp.error) {
              const code = resp.error === 'access_denied' ? 'scope_denied' : 'unknown'
              return reject(new AuthError(code, resp.error_description || resp.error))
            }
            if (!google.accounts.oauth2.hasGrantedAllScopes(resp, DRIVE_FILE_SCOPE)) {
              return reject(new AuthError('scope_denied'))
            }
            resolve({ value: resp.access_token, expiresAt: now() + Number(resp.expires_in) * 1000 })
          },
          error_callback: (err) =>
            reject(
              new AuthError(
                err.type === 'popup_closed' ? 'popup_closed' : err.type === 'popup_failed_to_open' ? 'popup_blocked' : 'unknown',
                err.message,
              ),
            ),
        })
        client.requestAccessToken()
      })
    },

    async revoke(token) {
      try {
        await load()
        await new Promise<void>((resolve) => google.accounts.oauth2.revoke(token, () => resolve()))
      } catch {
        // Offline or blocked: the token expires within the hour anyway.
      }
    },

    preload() {
      loadGis().catch(() => {})
    },
  }
}
