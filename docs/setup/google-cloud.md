# Set up Google sign-in and Drive access

Treasury signs people in with Google entirely in the browser and keeps each ledger in the person's own Google Drive ([ADR-0001](../adr/0001-browser-only-google-authorization.md)). To run it, you need a Google Cloud project with an OAuth client. This guide creates one and signs you in on `http://localhost:3000`.

You need about 15 minutes and a Google account. Nothing here costs money.

> Console labels below match the **Google Auth Platform** pages of the Google Cloud console as of 2026. If a label has moved, look for the same field under Google Auth Platform.

What you end up with:
- a project named **Treasury** with the Google Drive API turned on
- a consent screen that asks only for `drive.file` (Treasury's own files in Drive, nothing else)
- a **Web application** OAuth client whose **Client ID** goes into `.env.local`

Treasury never uses a client secret or a refresh token, so there is nothing secret to store on the server.

## 1. Create a project

1. Open [console.cloud.google.com](https://console.cloud.google.com) and sign in.
2. Click the project picker at the top of the page, then **New project**.
3. Set **Project name** to `Treasury`. Leave **Location** as it is.
4. Click **Create**, wait for the notification, then pick **Treasury** in the project picker so the next steps apply to it.

## 2. Turn on the Google Drive API

1. Open the menu (☰) → **APIs & Services** → **Library**.
2. Search for `Google Drive API` and open it.
3. Click **Enable**.

## 3. Branding

1. Open the menu → **Google Auth Platform** → **Branding**. If it shows **Get started**, click it; the same fields follow as a short wizard.
2. Fill in:

   | Field | Value |
   |---|---|
   | App name | `Treasury` |
   | User support email | your own address |
   | Application home page | `https://treasury.bangmarcel.art` |
   | Application privacy policy link | `https://treasury.bangmarcel.art/privacy` |
   | Authorized domains | `bangmarcel.art` |
   | Developer contact information | your own address |

3. Leave **App logo** empty. A logo makes Google require brand verification before the consent screen shows it.
4. Click **Save**.

Both links must open once the app is deployed ([deploy.md](deploy.md)); `/privacy` is public and needs no sign-in. While the project is in Testing (below), Google does not check them.

## 4. Audience

1. Open **Google Auth Platform** → **Audience**.
2. **User type:** choose **External**, so any Google account can use Treasury once it is published.
3. **Publishing status** stays **Testing** for now. Under **Test users**, click **Add users**, enter your own Google address (and anyone else who will try it), then **Save**.

While the project is in Testing:
- at most **100 test users** can sign in, and only accounts on the list can sign in at all;
- each tester must **approve access again every 7 days**.

Publishing the app so that anyone can sign in is covered in [Going to production](#going-to-production).

## 5. Data Access

1. Open **Google Auth Platform** → **Data Access**.
2. Click **Add or remove scopes**.
3. Filter for `drive.file` and tick `https://www.googleapis.com/auth/drive.file` ("See, edit, create, and delete only the specific Google Drive files you use with this app").
4. Click **Update**, then **Save**.

`drive.file` is a **non-sensitive** scope, so no Google review is needed, now or when you publish. With it, Treasury can see only the files it created itself. Do not add other scopes: the app asks for `drive.file` alone, and extra scopes would only make the consent screen ask for more.

## 6. Clients

1. Open **Google Auth Platform** → **Clients** → **Create client**.
2. **Application type:** `Web application`.
3. **Name:** `Treasury web` (only you see it).
4. Under **Authorized JavaScript origins**, click **Add URI** twice and enter exactly:
   - `http://localhost:3000`
   - `https://treasury.bangmarcel.art`
5. Leave **Authorized redirect URIs** empty. The browser token flow uses a popup and needs none.
6. Click **Create**.
7. Copy the **Client ID**. It looks like `123456789012-abc…xyz.apps.googleusercontent.com`.

Google also shows a client secret. Treasury never uses it: don't copy it anywhere. The Client ID is public by design; it ends up in the app's JavaScript.

## 7. Configure the app

1. In the project folder, copy the example file:

   ```bash
   cp .env.example .env.local
   ```

2. Put the Client ID after the `=` in `.env.local`:

   ```
   VITE_GOOGLE_CLIENT_ID=123456789012-abc…xyz.apps.googleusercontent.com
   ```

   `.env.local` is ignored by git (`*.local` in `.gitignore`).
3. Restart the dev server: stop `npm run dev` with Ctrl+C and start it again. Vite reads `.env.local` only when it starts.

## 8. Verify

1. Run `npm run dev` and open `http://localhost:3000`. You land on the sign-in screen.
2. Click **Continue with Google**. A Google popup opens.
3. Pick the account you added as a test user. Google warns that the app isn't verified yet: click **Continue**.
4. Approve the Drive permission. Keep its checkbox ticked if Google shows one.
5. The popup closes and you land on **Home**. **Settings** shows your name and email under **Google account**.

## 9. Troubleshooting

| What you see | Cause and fix |
|---|---|
| "Google client ID is not configured" on the sign-in screen | `.env.local` is missing, the variable name is misspelt, or the dev server was not restarted after editing it. The name must be exactly `VITE_GOOGLE_CLIENT_ID`. |
| `Error 400: origin_mismatch` in the popup | The page's origin is not listed under **Authorized JavaScript origins**, or is written differently. It must match exactly: `http` vs `https`, the port (`:3000`), and no trailing slash or path. Changes can take a few minutes to apply. |
| A blank popup, or the popup closes and nothing happens | The page is missing the `Cross-Origin-Opener-Policy: same-origin-allow-popups` header, so the popup can't report back. Check with `curl -sI http://localhost:3000/ \| grep -i cross-origin-opener-policy`. `vite.config.ts` sets it for `npm run dev`, `npm run preview` and the Nitro build. |
| `Error 403: access_denied`, "Treasury has not completed the Google verification process" | The project is still in Testing and your account is not on the **Test users** list (step 4). Add it and try again, or [publish the app](#going-to-production). |
| "Allow pop-ups for this site and try again." | The browser blocked the popup. Allow pop-ups for `localhost:3000` in the address bar's pop-up indicator, then click **Continue with Google** again. |
| "Treasury needs access to its own Drive files to store your ledger." | The Drive permission was unticked or declined in the popup. Click **Continue with Google** again and approve it. |

## How your data is stored in Drive

Treasury keeps your ledger on the device first, so it works offline. It syncs a copy to one file in your own Google Drive:

```
My Drive › .treasury › treasury-data.json
```

**What the file holds.** Every wallet and entry as JSON, in the same format as a JSON backup. Deleted entries stay in the file as records marked `"deleted": true`, so a delete on one device reaches your other devices.

**How it is found.** Treasury tags the folder and the file with a hidden marker (an app property) and looks them up by that marker, not by name. You can rename `treasury-data.json`, rename `.treasury` or move them elsewhere in My Drive, and sync keeps working.

**When it syncs.**
- when the app opens
- every 5 minutes while changes are waiting
- when the connection comes back
- when you switch away from the app
- when you tap **Sync now** in **Settings › Sync**
- before you sign out

**How devices merge.** Each sync downloads the Drive file and compares it with the device record by record. For each wallet and entry, the most recent edit wins, whichever device made it, and the result is written back. Two devices that edit different entries at the same time both keep their changes. When they edit the same entry, the later edit wins. "Later" follows each device's clock, so a device whose clock is far off can win when it shouldn't.

**If you trash the file or the folder.** At the next sync Treasury creates a new `.treasury` folder and `treasury-data.json` from the device's copy. Your other devices merge their own copies into it when they next sync. To start over completely, sign out on every device with **Remove this account's data from this device** ticked, then trash the folder.

**"Drive file problem".** Treasury found `treasury-data.json` but couldn't read it, for example because it was edited by hand. Treasury then stops syncing and never writes over the file; your device copy is untouched. Either restore an earlier version of the file (in Drive, right-click the file → **File information** → **Manage versions**), or move the file to the trash and tap **Retry** in **Settings › Sync**, so Treasury writes a new one from this device.

**What Treasury can see.** The `drive.file` permission lets Treasury see only the folder and file it created itself. It can't list, open or change anything else in your Drive.

**Sync now.** Google's access token for a browser app lasts about an hour, with no way to renew it silently. When it runs out, the sync indicator turns into a mustard **Sync now** button (on Home, in the side nav, and in Settings). Tap it: Google's popup opens with your account already chosen, and the sync runs in the same tap. Until you do, changes stay safe on the device. Treasury never opens the popup by itself.

**Removing Treasury's access.** Open [myaccount.google.com/connections](https://myaccount.google.com/connections) (your Google Account's list of third-party apps with access), choose **Treasury**, and remove its access. Your Drive file stays where it is; delete it yourself if you no longer want it.

## Going to production

While the project is in Testing, only listed test users can sign in, and each must approve again every 7 days. Publishing removes both limits. Deploy first ([deploy.md](deploy.md)), so the links Google shows on the consent screen work.

### 1. Check Branding

1. Open **Google Auth Platform** → **Branding**.
2. Confirm **Application home page** is `https://treasury.bangmarcel.art` and **Application privacy policy link** is `https://treasury.bangmarcel.art/privacy`, and that **Authorized domains** lists `bangmarcel.art`.
3. Open both links in a private browser window. The home page shows the sign-in screen with a **Privacy** link, and `/privacy` opens without signing in.

### 2. Check the client's origin

1. Open **Google Auth Platform** → **Clients** → **Treasury web**.
2. Confirm **Authorized JavaScript origins** has `https://treasury.bangmarcel.art`, written exactly like that (no trailing slash). Keep `http://localhost:3000` for development.

### 3. Publish

1. Open **Google Auth Platform** → **Audience**.
2. Under **Publishing status**, click **Publish app**, then **Confirm**.
3. The status reads **In production**.

Because the only scope is `drive.file`, which is non-sensitive, publishing needs no verification review. From now on:
- any Google account can sign in, not just the test users, and there is no 100-user cap;
- approvals no longer expire after 7 days;
- the **Test users** list no longer matters.

To check, open `https://treasury.bangmarcel.art` in a private window and sign in with an account that was never a test user.

### 4. Optional: brand verification

Until the brand is verified, Google may show the domain (`bangmarcel.art`) on the consent screen instead of the name **Treasury**, and it shows no logo. Brand verification puts the name, and a logo if you add one, on the consent screen. Treasury works the same either way.

1. **Prove you own the domain.** In [Google Search Console](https://search.google.com/search-console), add a **Domain** property for `bangmarcel.art`. Search Console gives you a TXT record: add it in the Cloudflare dashboard under the domain's **DNS › Records** (type `TXT`, name `@`, the value Search Console gave), then click **Verify** in Search Console. Use the same Google account that owns the Cloud project.
2. **Optionally add the logo.** In **Branding**, upload the app mark as a square 120×120 px PNG (resize `public/icons/icon-512.png`), then **Save**.
3. **Submit.** Open **Google Auth Platform** → **Verification Center** and submit for brand verification. Google checks that the home page and privacy policy are on the verified domain, that the home page links to the privacy policy, and that the app name matches. It usually takes a few business days; the Verification Center shows the result.

Do not add scopes when you submit. A sensitive or restricted scope would turn this into a full app verification.
