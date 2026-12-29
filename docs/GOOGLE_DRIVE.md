# Google Drive backup – one-time Google Cloud setup

StallSathi can save a backup to the user's own Google Drive and restore it on a new phone with the
same Google account. The app code is already done. You only need to set up Google Cloud once.

**No client ID or secret goes into the app code or GitHub.** Google recognises the Android app by
its package name (`com.thelakhata.app`) and signing certificate (SHA-1). The app asks for the
`drive.file` scope, so it can only see and use the backup file it creates in the user's Drive, not
the user's other files. That scope is non-sensitive, so Google does not need a security review.

The backup file is `StallSathi-backup.json`, saved in the user's **My Drive**. It is a normal file
the user can see and delete. It stays in Google Drive when the app is uninstalled.

## 1. Create or pick a Google Cloud project

1. Go to https://console.cloud.google.com and sign in with the Google account you use for Play Console.
2. Use your existing `StallSathi Release` project, or create a new one (top bar → project list → **New project**).
3. Make sure the project is selected.

## 2. Turn on the Google Drive API

1. Left menu → **APIs & Services → Library**.
2. Search `Google Drive API`, open it, click **Enable**.

## 3. Set up the Google Auth Platform / OAuth consent screen

1. Go to **Google Auth Platform** (left menu → **APIs & Services → OAuth consent screen** / **Google Auth platform**).
2. **Get started** (first time only):
   - **Branding:** App name `StallSathi`, user support email (your email).
   - **Audience:** **External**.
   - **Contact information:** your email.
   - Agree and **Create**.
3. **Data access** → **Add or remove scopes** → add these scopes:
   - `https://www.googleapis.com/auth/drive.file` (see, create and use only the files the app creates in Drive)
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
   Save.
4. **Audience** → while testing, add your own Google account under **Test users** (and any other test accounts).
   When you are ready for all users, click **Publish app** (non-sensitive scopes do not need verification).

## 4. Create Android OAuth client IDs (one for each signing key)

1. Go to **Google Auth Platform → Clients** (or **APIs & Services → Credentials**) → **Create credentials** →
   **OAuth client ID** → application type **Android**.
2. Name: e.g. `StallSathi upload key`. Package name: `com.thelakhata.app`.
3. Paste the **SHA-1** fingerprint of the signing certificate (see below). Create.

Create one Android client for each key you use:

| Key | SHA-1 |
|---|---|
| GitHub Actions upload key (current sideload / GitHub Release APK and Play upload) | `43:92:A4:2D:33:DE:19:70:56:AA:23:25:5F:B6:2E:2C:A6:72:50:7E` |
| Play App Signing key (real Play Store installs) | Play Console → your app → **Test and release → Setup → App signing** → **App signing key certificate** → copy the **SHA-1 certificate fingerprint**. (Only needed after the app is on Play.) |
| Debug key (only for testing a local debug build) | `46:B3:F9:36:76:5B:8F:C2:6D:E5:C5:43:F6:3D:15:72:DB:47:32:4B` |

You can check the SHA-1 of an APK with:
`apksigner verify --print-certs StallSathi-1.4.1.apk`

You can add more than one Android OAuth client to the same project. No client ID is copied into the app.
All clients must be in the same project where the Google Drive API is enabled.

## 5. How daily backup works (no action needed)

- When the user taps **Sign in with Google & turn on backup**, the app asks for Google consent once and
  uploads the first backup.
- After that, the app uploads again about 5 seconds after a data change, and once each day when the app
  is opened or brought back to the front (if the last backup was on an earlier date).
- The app uploads only when the data changed since the last backup. An unchanged app does not upload again,
  so it uses less mobile data.
- On later days the app asks Google for a token without showing a sign-in screen
  (`authorize({ silent: true })`). Google returns a token if access was granted before. If Google needs
  the user again, the app shows **Tap Back up now to sign in again** and never opens a sign-in screen
  on its own.
- The sign-in token stays only in memory. It is never saved on the phone.

## 6. Test it on the phone

1. Build and install the app (`npm run sync`, `npm run build:debug`, then
   `adb install -r android\app\build\outputs\apk\debug\app-debug.apk` — or use the GitHub Release APK).
   - A debug APK uses the debug key, so the **debug SHA-1** client must exist.
   - The GitHub/Play APK uses the upload key or Play App Signing key, so those SHA-1 clients must exist.
2. Open **Settings → ☁️ Google Drive backup → Sign in with Google & turn on backup**.
3. Pick your Google account and allow Drive access. The app uploads the backup and shows
   **Backup is ON for your-email@gmail.com** with the last backup time.
4. Open https://drive.google.com on a computer and check that **StallSathi-backup.json** is in **My Drive**.
5. Make a sale or add stock. After about 5 seconds the backup uploads again.
6. Test daily backup: change the phone date to the next day (or wait a day), open the app, and check that
   the last backup time updates without a sign-in screen.
7. Test restore after uninstall: uninstall the app, install it again (or install it on another phone), open
   **Settings → Restore from Google Drive**, sign in with the same Google account, and check that the data
   comes back. Then check that the app still has backup on.
8. Test **Turn off Google Drive backup**: it must turn off without showing any Google screen, and
   **StallSathi-backup.json** must still be in Google Drive.

## Common problems

- **"Google sign-in failed" / error 10 (DEVELOPER_ERROR):** the package name or SHA-1 does not match
  an Android OAuth client in the same Google Cloud project where the Drive API is enabled.
- **"Access blocked: StallSathi has not completed the Google verification process" / app is in testing:**
  add your Google account under **Audience → Test users**, or publish the app.
- **Sign-in works but upload says HTTP 403:** the Google Drive API is not enabled, or the
  `drive.file` scope is missing from **Data access** on the consent screen.
- **Sign-in works but upload says HTTP 404 on PATCH:** the backup file was deleted in Google Drive while
  the app kept the file id. Tap Back up now again; the app lists Drive before each upload and creates a
  new file if it is gone.
- **Works on one phone but not another:** each signing key needs its SHA-1 registered
  (debug build vs upload/Play build).
- **Turn off, then turn on again says "Google Drive access was not given":** Google Play Services keeps the
  old sign-in token in a local cache for a short time. v1.4.1 clears that cached token when backup is turned
  off, and clears it again if Google says the token is not valid. Then the app asks Google for access again
  (the Google consent screen). On older builds, wait about one hour or clear the Google Play Services cache.
- **The last backup time changes every few seconds (v1.4.0):** v1.4.0 uploaded the backup again right after
  each upload, because reading the data for the backup fired the "data changed" event. v1.4.1 fixes this.
- **Existing user from v1.3.0 test builds:** v1.3.0 used the hidden `drive.appdata` folder. Delete the
  app's old hidden data in Google Drive (`drive.google.com → Settings → Manage apps → StallSathi →
  Options → Delete hidden app data`) and turn backup on again with v1.4.0.

## What not to do

- Do not put a client secret in the app or in GitHub. Android OAuth clients have no secret.
- Do not ask for the full `https://www.googleapis.com/auth/drive` scope. The app only needs `drive.file`.
