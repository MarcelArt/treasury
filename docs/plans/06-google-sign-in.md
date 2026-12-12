# 06 · Google sign-in, session and setup guide

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:**
- The first time someone opens the app, they must **sign in with Google**. Sign-in runs entirely in the browser, uses the GIS token model, and asks only for the `drive.file` permission ([ADR-0001](../adr/0001-browser-only-google-authorization.md)).
- The app gets the person's identity from Drive `about.get`, remembers it on the device, and opens that account's local copy. After that the app opens without a network connection.
- Signing out offers to remove this account's data from the device; that option is ticked by default.
- `docs/setup/google-cloud.md` walks the owner through creating the Google Cloud project and OAuth client.

**Prerequisites:** [03](03-app-shell-i18n-theme.md) (layout, settings, i18n), [05](05-local-ledger-storage.md) (`LedgerProvider`, `deleteLedgerDb`).

**Ends when:** a real Google account can sign in at `http://localhost:3000` and see Home and its name in Settings. Without a session, every `_app` route redirects to `/signin`. The guide exists. Syncing data to Drive is step 13; this step only reads identity.

## Starting point

- `src/routes/_app.tsx` (from step 03) is a pathless layout with no guard yet.
- `src/routes/__root.tsx` renders the providers from step 03.
- `src/lib/db/ledger-context.tsx` provides `LedgerProvider({ accountId })`, and `src/lib/db/ledger-db.ts` provides `deleteLedgerDb(accountId)` (both from step 05).
- `tsconfig.json` has `"types": ["vite/client"]`, which hides other global type packages until they are added there.
- `vite.config.ts` has no `server.headers`. The `nitro()` plugin has no `routeRules`.
- Verified GIS and Drive facts (sources are listed in ADR-0001):
  - **Load and request:** load `https://accounts.google.com/gsi/client`, then call `google.accounts.oauth2.initTokenClient({ client_id, scope, callback, error_callback, prompt, login_hint })` and `tokenClient.requestAccessToken()`. The request must happen inside a click handler.
  - **Response:** the callback receives a `TokenResponse` with `access_token`, `expires_in` (seconds; read it rather than assuming 3600), `scope` and `error`. `error_callback` receives `{ type: 'popup_failed_to_open' | 'popup_closed' | 'unknown' }`.
  - **Checks and revocation:** `google.accounts.oauth2.hasGrantedAllScopes(resp, scope)` checks the granted scopes. `google.accounts.oauth2.revoke(token, done)` revokes a token.
  - **Identity:** `GET https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,permissionId,photoLink)` works with `drive.file`, and `fields` is required. `permissionId` is the stable account key.
  - **Popup header:** popups need the response header `Cross-Origin-Opener-Policy: same-origin-allow-popups`.

Files:

| Path | Change |
|---|---|
| `package.json` | dev dependency `@types/google.accounts` |
| `tsconfig.json` | `"types": ["vite/client", "google.accounts"]` |
| `src/env.d.ts` | **new**: `ImportMetaEnv.VITE_GOOGLE_CLIENT_ID` |
| `.env.example` | **new**: `VITE_GOOGLE_CLIENT_ID=` |
| `vite.config.ts` | COOP header for dev and preview, plus Nitro `routeRules` |
| `src/lib/google/gis.ts` | **new**: `loadGis()` |
| `src/lib/google/auth-client.ts` | **new**: `AuthClient`, `AccessToken`, `AuthError`, `createGisAuthClient()` |
| `src/lib/google/drive-client.ts` | **new**: `DriveClient` (just `getAbout` for now; step 13 extends it), `createHttpDriveClient()`, error classes |
| `src/lib/google/session.ts` | **new**: `StoredSession`, `sessionStore`, `useStoredSession()` |
| `src/lib/services.tsx` | **new**: `AppServices`, `ServicesProvider`, `useServices()`, `createDefaultServices()` |
| `src/features/auth/SessionProvider.tsx` | **new**: `SessionProvider`, `useSession()` |
| `src/features/auth/SignInScreen.tsx`, `SignOutDialog.tsx`, `AccountSection.tsx`, `require-session.ts` | **new** |
| `src/routes/signin.tsx` | **new**: public route |
| `src/routes/_app.tsx` | **modify**: `beforeLoad` guard, `SessionProvider` and `LedgerProvider` |
| `src/routes/__root.tsx` | **modify**: wrap in `ServicesProvider` |
| `src/features/settings/SettingsScreen.tsx` | **modify**: add `AccountSection` |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `auth` section |
| `src/test/fakes/fake-auth.ts`, `src/test/fakes/fake-drive.ts` | **new** test doubles |
| `docs/setup/google-cloud.md` | **new** guide |

## Design

1. **Environment.** `VITE_GOOGLE_CLIENT_ID` is read at build time. It is public, and the app never uses a client secret. Developers put it in `.env.local`, which `.gitignore` already covers through `*.local`. Step 16 passes it to the Docker build as a build argument.

2. **Popup header.** Without this header, the GIS popup can't report back to the page.

```ts
// vite.config.ts (modify)
const COOP = { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }
const config = defineConfig({
  resolve: { tsconfigPaths: true },
  server: { headers: COOP },
  preview: { headers: COOP },
  plugins: [
    devtools(),
    nitro({
      rollupConfig: { external: [/^@sentry\//] },
      routeRules: { '/**': { headers: { 'cross-origin-opener-policy': 'same-origin-allow-popups' } } },
    }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
})
```

3. **Auth client.** A new token client is created for each request, so `login_hint` and `prompt` can be passed in its init config. The request must be called inside a click handler.

```ts
// src/lib/google/auth-client.ts (new)
export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
export interface AccessToken { value: string; expiresAt: number } // epoch ms
export type AuthErrorCode = 'popup_closed' | 'popup_blocked' | 'scope_denied' | 'offline' | 'unknown'
export class AuthError extends Error { constructor(public code: AuthErrorCode, message?: string) { super(message ?? code) } }

export interface AuthClient {
  requestAccessToken(opts: { loginHint?: string; prompt?: '' | 'select_account' | 'consent' }): Promise<AccessToken>
  revoke(token: string): Promise<void>
}

export function createGisAuthClient(clientId: string, now = Date.now): AuthClient {
  return {
    async requestAccessToken({ loginHint, prompt = '' }) {
      await loadGis() // rejects with AuthError('offline') if the script cannot load
      return new Promise((resolve, reject) => {
        const client = google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: DRIVE_FILE_SCOPE,
          prompt,
          login_hint: loginHint,
          callback: (resp) => {
            if (resp.error) return reject(new AuthError('unknown', resp.error_description ?? resp.error))
            if (!google.accounts.oauth2.hasGrantedAllScopes(resp, DRIVE_FILE_SCOPE)) return reject(new AuthError('scope_denied'))
            resolve({ value: resp.access_token, expiresAt: now() + Number(resp.expires_in) * 1000 })
          },
          error_callback: (err) =>
            reject(new AuthError(err.type === 'popup_closed' ? 'popup_closed' : err.type === 'popup_failed_to_open' ? 'popup_blocked' : 'unknown')),
        })
        client.requestAccessToken()
      })
    },
    revoke: (token) => new Promise((resolve) => google.accounts.oauth2.revoke(token, () => resolve())),
  }
}
```

   `loadGis()` adds the script tag once and caches the promise. It rejects with `AuthError('offline')` when `navigator.onLine` is false or the script fails to load.

4. **Drive client.** For now it has only `getAbout`; step 13 adds the file operations. Every request goes through one `driveFetch` helper, which maps failures to typed errors:

| Failure | Error |
|---|---|
| 401 | `DriveAuthError` |
| 429, or 403 with reason `rateLimitExceeded` / `userRateLimitExceeded` | `DriveRateLimitError` |
| 404 | `DriveNotFoundError` |
| a `fetch` TypeError, or offline | `DriveOfflineError` |
| anything else | `DriveError` |

```ts
// src/lib/google/drive-client.ts (new)
export interface DriveUser { permissionId: string; displayName: string; emailAddress?: string; photoLink?: string }
export interface DriveClient { getAbout(): Promise<DriveUser> /* step 13 adds file operations */ }
export function createHttpDriveClient(getAccessToken: () => string | null, fetchImpl: typeof fetch = fetch): DriveClient
// getAbout → GET https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,permissionId,photoLink)
//            with Authorization: Bearer <token>; returns body.user
```

5. **Session store.** This is an external store like `deviceSettings` from step 03, and it follows these rules:

| What | Where it's kept | Why |
|---|---|---|
| Identity: `StoredSession = { accountId, email, name, photoUrl }` | `localStorage['treasury.session']` | survives restarts and works offline |
| Access token: `AccessToken` | `sessionStorage['treasury.token']` | survives a reload within the hour, but is never kept long-term |

   - `isTokenValid(now)` is true only when the token exists and `expiresAt − 60_000 > now`.
   - `clearToken()` and `clearSession()` remove each entry.

```ts
// src/lib/google/session.ts (new)
export interface StoredSession { accountId: string; email: string; name: string; photoUrl: string | null }
export const sessionStore = {
  getSession(): StoredSession | null, setSession(s: StoredSession): void, clearSession(): void,
  getToken(): AccessToken | null, setToken(t: AccessToken): void, clearToken(): void,
  isTokenValid(now?: number): boolean,
  subscribe(listener: () => void): () => void,
}
```

6. **Services seam.** Tests swap in fakes here. `createDefaultServices()` builds the real ones from `import.meta.env.VITE_GOOGLE_CLIENT_ID`. If that value is empty, the sign-in screen shows "Google client ID is not configured. See docs/setup/google-cloud.md" instead of the button.

```ts
// src/lib/services.tsx (new)
export interface AppServices {
  auth: AuthClient
  createDrive: (getAccessToken: () => string | null) => DriveClient
  deleteLocalData: (accountId: string) => Promise<void>   // default: deleteLedgerDb
  now: () => number
}
```

7. **Session provider.** `SessionProvider` (inside `_app`) exposes `useSession()` with:
   - `session: StoredSession` (always present inside `_app`)
   - `hasValidToken: boolean`
   - `drive: DriveClient`, built with `services.createDrive(() => sessionStore.getToken()?.value ?? null)`
   - `reconnect(): Promise<void>`: call from a click only. It calls `auth.requestAccessToken({ loginHint: session.email, prompt: '' })` and then `sessionStore.setToken`.
   - `signOut({ removeLocalData }): Promise<void>`
   - `registerBeforeSignOut(fn: () => Promise<{ ok: boolean; pending: number }>): () => void`. Step 13 registers a function here that syncs first.

8. **Sign-in flow** (`SignInScreen`, route `/signin`). One button, "Continue with Google", which runs:

```ts
async function handleSignIn() {            // onClick only
  const token = await services.auth.requestAccessToken({ prompt: 'select_account' })
  sessionStore.setToken(token)
  const user = await services.createDrive(() => token.value).getAbout()
  sessionStore.setSession({ accountId: user.permissionId, email: user.emailAddress ?? '', name: user.displayName, photoUrl: user.photoLink ?? null })
  await navigate({ to: '/' })
}
```

   The screen handles these cases, with messages in both languages:

| Situation | Behaviour |
|---|---|
| Offline (`navigator.onLine === false`) | The button is disabled, with the note "Connect to the internet to sign in the first time." |
| `popup_closed` | "Sign-in was cancelled." |
| `popup_blocked` | "Allow pop-ups for this site and try again." |
| `scope_denied` | "Treasury needs access to its own Drive files to store your ledger." |
| Already signed in | `beforeLoad` redirects to `/`. |

   The screen links to `/privacy`, which arrives in step 16. Until then, render the link without `to` type-checking: `<a href="/privacy">`.

9. **Guard and providers.**

```tsx
// src/routes/_app.tsx (modify)
export const Route = createFileRoute('/_app')({
  beforeLoad: () => requireSession(),
  component: AppLayout,
})

// src/features/auth/require-session.ts (new)
export function requireSession(store = sessionStore): StoredSession {
  const session = store.getSession()
  if (!session) throw redirect({ to: '/signin' })
  return session
}
function AppLayout() {
  const session = useStoredSession()!                 // non-null after beforeLoad
  return (
    <SessionProvider>
      <LedgerProvider accountId={session.accountId}>
        <AppShell><Outlet /></AppShell>
      </LedgerProvider>
    </SessionProvider>
  )
}
```

   `beforeLoad` runs only in the browser because of `defaultSsr: false` (step 02).

10. **Sign out** (`SignOutDialog`, opened from `AccountSection` in Settings):
    - It shows a checkbox, "Remove this account's data from this device", **ticked by default**.
    - On confirm, it runs the registered before-sign-out functions. If one returns `ok: false`, it shows "N changes aren't in Drive yet. Sign out anyway?" with *Cancel* / *Sign out anyway*.
    - Then it revokes the token (best effort, only if one exists), clears the token and session, closes the database, calls `services.deleteLocalData(accountId)` if the box is ticked, and navigates to `/signin`.
    - `AccountSection` shows the photo, name and email.

11. **Setup guide** `docs/setup/google-cloud.md` (**new**). Use numbered steps, exact field values, and what to click. Note that console labels reflect the Google Auth Platform as of 2026.
    1. **Create a project.** In console.cloud.google.com, create a new project named "Treasury".
    2. **Enable the Google Drive API.** Go to APIs & Services → Library → "Google Drive API" → Enable.
    3. **Branding.** Under Google Auth Platform → Branding, set:
       - App name: Treasury
       - Support email: the owner's address
       - Home page: `https://treasury.bangmarcel.art`
       - Privacy policy: `https://treasury.bangmarcel.art/privacy`
       - Authorized domain: `bangmarcel.art`
       - Developer contact: the owner's address
    4. **Audience.** Choose External. While the project is in Testing, add your Google address under Test users. Explain the limits: at most 100 test users, and each tester must approve access again every 7 days. Publishing is covered in step 16's section.
    5. **Data Access.** Add the scope `https://www.googleapis.com/auth/drive.file`. It is labelled non-sensitive, so no review is needed.
    6. **Clients.** Create an OAuth client of type Web application. Under Authorized JavaScript origins, add `http://localhost:3000` and `https://treasury.bangmarcel.art`. No redirect URIs are needed, and there is no client secret to keep.
    7. **Configure the app.** Copy the Client ID into `.env.local` as `VITE_GOOGLE_CLIENT_ID=…`, then restart `npm run dev`.
    8. **Verify.** Run `npm run dev`, open `http://localhost:3000`, click Continue with Google, and approve the Drive permission. You should land on Home.
    9. **Troubleshooting.** Cover these errors:
       - `origin_mismatch`: the origin is missing or written differently (http vs https, or the port).
       - A blank popup: the COOP header is missing.
       - `access_denied`: you are not on the test-user list.
       - The popup is blocked by the browser.

    Leave two headings for later steps to fill in: "How your data is stored in Drive" (step 13) and "Going to production" (step 16).

## Tests

Fakes (**new**):
- `src/test/fakes/fake-auth.ts`: `FakeAuthClient` with `nextResult: AccessToken | AuthError`, a list of recorded `calls`, and a `revoked` list.
- `src/test/fakes/fake-drive.ts`: `FakeDrive implements DriveClient`, where `user` is settable. Step 13 extends it.

| File | Interface | Setup → action → expected |
|---|---|---|
| `src/lib/google/session.test.ts` (**new**) | `sessionStore` | (a) After `setSession`, `getSession` returns an equal object, read back from `localStorage`. (b) With a token `expiresAt = now + 61_000`, `isTokenValid(now)` is true; with `now + 59_000` it is false. (c) The token is kept in `sessionStorage`, not `localStorage`. (d) `clearSession` notifies subscribers. |
| `src/lib/google/drive-client.test.ts` (**new**) | `createHttpDriveClient` with a stub `fetchImpl` | (a) `getAbout` sends `Authorization: Bearer t1` to a URL that contains `fields=user(`, and returns `user`. (b) 401 → `DriveAuthError`. (c) 403 with `{"error":{"errors":[{"reason":"userRateLimitExceeded"}]}}` → `DriveRateLimitError`. (d) `fetchImpl` throws `TypeError` → `DriveOfflineError`. |
| `src/features/auth/SignInScreen.test.tsx` (**new**) | `SignInScreen` with `ServicesProvider` fakes, via `renderWithRouter(<SignInScreen />, { path: '/signin' })` | (a) Success: the fake token and the user `{ permissionId: 'p1', displayName: 'Ani', emailAddress: 'ani@example.com' }` → after the click, `sessionStore.getSession().accountId === 'p1'` and the `route:/` placeholder is shown. (b) `AuthError('popup_closed')` → "Sign-in was cancelled." is shown and there is no session. (c) `scope_denied` → the Drive explanation is shown. (d) `navigator.onLine` mocked to false → the button is disabled. (e) Empty client ID → the configuration message. |
| `src/features/auth/SignOutDialog.test.tsx` (**new**) | `SignOutDialog` inside `SessionProvider` with fakes | (a) With the box ticked by default, Confirm → `deleteLocalData('p1')` is called once, the session is cleared, and `auth.revoked` contains the token. (b) With the box unticked → `deleteLocalData` is not called. (c) A registered before-sign-out function returns `{ ok: false, pending: 3 }` → the "3 changes" warning appears, and nothing is cleared until *Sign out anyway*. |
| `src/features/auth/require-session.test.ts` (**new**) | `requireSession` | No session → it throws a value for which `isRedirect(value)` is true, pointing to `/signin`. With a session → it returns that session. |

```bash
npm test
```

**Manual checks** (with a real client ID in `.env.local`, then `npm run dev`):
1. Open `http://localhost:3000/` and you are redirected to `/signin`. Click Continue with Google, pick an account, and approve. You land on Home, and Settings shows your name and email.
2. Reload the page. You stay signed in, and the token survives in `sessionStorage` (DevTools → Application).
3. Delete `treasury.token` from `sessionStorage` and reload. The app still opens on Home; reconnecting comes in step 13.
4. Sign out with the box ticked. DevTools → Application → IndexedDB no longer lists `treasury-<permissionId>`.
5. Run `curl -sI http://localhost:3000/ | grep -i cross-origin-opener-policy`. It shows `same-origin-allow-popups`.

## Done when

1. A first launch without a session always lands on `/signin`. Sign-in uses only the browser token flow with the `drive.file` scope, and no secret exists anywhere.
2. The account key is the Drive `permissionId`. Its local copy opens in `treasury-<permissionId>`, and different Google accounts on one device never share data.
3. After signing in once, the app opens on Home without a token and without a network connection. The token lives only in `sessionStorage`.
4. Sign-out offers to remove local data (ticked by default), revokes the token, and calls the registered pre-sign-out checks.
5. `docs/setup/google-cloud.md` lets a newcomer create the project, consent screen and client, then sign in locally.
6. The COOP header is present in dev and in the Nitro build. `npm test` and `npm run typecheck` pass.
