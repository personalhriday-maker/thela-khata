# Google Drive backup – one-time Google Cloud setup

StallSathi can save a backup to the user's own Google Drive and restore it on a new phone with the
same Google account. The app code is already done. You only need to set up Google Cloud once.

**No client ID or secret goes into the app code or GitHub.** Google recognises the Android app by
its package name (`com.thelakhata.app`) and signing certificate (SHA-1). The app asks for the
`drive.appdata` scope, so it can only see its own hidden folder in Google Drive, not the user's
other files. That scope is non-sensitive, so Google does not need a security review.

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
   - `https://www.googleapis.com/auth/drive.appdata` (see, create and delete its own app data in Drive)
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

| Key | Where to get SHA-1 |
|---|---|
| GitHub Actions upload key | Run `keytool -list -v -keystore "$HOME\thela-upload-key.jks" -alias upload` and copy the **SHA1** line. (Password = your keystore password.) |
| Play App Signing key (real Play Store installs) | Play Console → your app → **Test and release → Setup → App signing** → **App signing key certificate** → copy the **SHA-1 certificate fingerprint**. |
| Debug key (only for testing on your computer) | Run `keytool -list -v -keystore "$HOME\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android` and copy the **SHA1** line. |

You can add more than one Android OAuth client to the same project. No client ID is copied into the app.

## 5. Test it on the phone

1. Build and install the app (`npm run sync`, `npm run build:debug`, then `adb install -r android\app\dist\...apk` —
   or download the APK from GitHub Actions).
   - A debug APK uses the debug key, so the **debug SHA-1** client must exist.
   - The GitHub/Play APK uses the upload key or Play App Signing key, so those SHA-1 clients must exist.
2. Open **Settings → ☁️ Google Drive backup → Sign in with Google & turn on backup**.
3. Pick your Google account and allow Drive access. The app uploads the backup and shows
   **Backup is ON for your-email@gmail.com** with the last backup time.
4. Make a sale or add stock. After about 5 seconds the backup uploads again.
5. To test restore: install the app on another phone (or clear app data), open
   **Settings → Restore from Google Drive**, sign in with the same Google account, and check that the data comes back.

## Common problems

- **"Google sign-in failed" / error 10 (DEVELOPER_ERROR):** the package name or SHA-1 does not match
  an Android OAuth client in the same Google Cloud project where the Drive API is enabled.
- **"Access blocked: StallSathi has not completed the Google verification process" / app is in testing:**
  add your Google account under **Audience → Test users**, or publish the app.
- **Sign-in works but upload says HTTP 403:** the Google Drive API is not enabled, or the
  `drive.appdata` scope is missing from **Data access** on the consent screen.
- **Works on one phone but not another:** each phone build needs its signing key SHA-1 registered
  (debug build vs Play build).

## What not to do

- Do not put a client secret in the app or in GitHub. Android OAuth clients have no secret.
- Do not ask for the full `https://www.googleapis.com/auth/drive` scope. The app only needs
  `drive.appdata`.
