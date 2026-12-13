import type { AccessToken, AuthClient, AuthError } from '#/lib/google/auth-client'

type RequestOptions = Parameters<AuthClient['requestAccessToken']>[0]

/** Stands in for Google's popup. Set `nextResult` to the token or the `AuthError` the next request gives. */
export class FakeAuthClient implements AuthClient {
  nextResult: AccessToken | AuthError = { value: 'fake-token', expiresAt: Date.now() + 3_600_000 }
  /** Every `requestAccessToken` call's options, in order. */
  calls: RequestOptions[] = []
  /** Every revoked token, in order. */
  revoked: string[] = []
  preloads = 0

  async requestAccessToken(opts: RequestOptions): Promise<AccessToken> {
    this.calls.push(opts)
    if (this.nextResult instanceof Error) throw this.nextResult
    return this.nextResult
  }

  async revoke(token: string): Promise<void> {
    this.revoked.push(token)
  }

  preload(): void {
    this.preloads += 1
  }
}
