# Browser-only Google authorization with an hourly reconnect

Treasury signs people in with the Google Identity Services **token model** (`google.accounts.oauth2.initTokenClient`) running entirely in the browser, asking only for `https://www.googleapis.com/auth/drive.file`. We chose this so the host never sees a Google secret, a refresh token or a session: the ledger stays between the person's device and their Drive.

## Consequences

- Google never issues a refresh token in this model. An access token lasts about an hour (`expires_in`), and getting a new one needs a user gesture that opens a popup. The app therefore shows a **Sync now** button when the token has expired (it reconnects, then syncs, in the same tap; until 2026-12-19 it read **Reconnect Drive**) and never requests a token from a timer, focus handler or page load.
- Identity comes from Drive `about.get?fields=user(...)`. `permissionId` is the stable account key for the local copy; `emailAddress` is passed back as `login_hint` on reconnect.
- The page must be served with `Cross-Origin-Opener-Policy: same-origin-allow-popups` so the GIS popup can report back.
- Long-lived background sync would need the authorization-code model with a backend that stores refresh tokens. Revisit this ADR if that ever becomes a requirement.

## Considered options

- **Code model with a small backend**: long-lived access, but the host holds refresh tokens for every user, which contradicts "my environment never holds their data or credentials".
