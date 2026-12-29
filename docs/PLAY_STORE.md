# Publish StallSathi on Google Play (free app, data stays on the phone)

This guide is written in simple words. Follow the parts in order. Once Part E is done, every push to GitHub
automatically builds a new version and sends it to Google Play. Users then get the update from the Play Store.

**What it costs:** Google Play asks for a one-time developer registration fee (US$25, about ₹2,000–₹2,200;
check the current price on the sign-up page). Publishing a free app has no further Play fees. GitHub and
GitHub Actions are free for a project like this.

**Where user data lives:** on the user's phone by default. The app has no StallSathi account, no StallSathi
server, no ads and no analytics. It uses the INTERNET permission only to check GitHub for app updates and, if
the user turns it on, to upload a backup file (`StallSathi-backup.json`) to the user's own Google Drive (`drive.file` scope). Nothing is
uploaded while Google Drive backup is off. Users can also export/import a backup file by hand. See
`docs/GOOGLE_DRIVE.md` for the one-time Google Cloud setup.

---

## Part A – Put the project on GitHub

1. Create a free account at https://github.com (if you do not have one).
2. Click **+** (top right) → **New repository**.
   - Repository name: `thela-khata`
   - Visibility: **Public** (free GitHub Actions minutes are unlimited for public repos) or Private.
   - Do **not** tick "Add a README".
   - Click **Create repository**.
3. The project folder on this computer is already a git repository with its first commit, and the remote
   `origin` is already set to `https://github.com/personalhriday-maker/thela-khata.git`. After you create the
   empty repository on GitHub, run in PowerShell inside `E:\thela-app`:

   ```powershell
   git push -u origin main
   ```

   A browser window may open and ask you to sign in to GitHub. Sign in once.

**Important secrets rules (already set up in `.gitignore`):** never commit the upload keystore (`.jks`),
`keystore.properties`, the Play service account JSON, or any password. They stay out of GitHub and are added
as GitHub **Secrets** in Part E.

---

## Part B – Put the privacy policy online

Google Play needs a public web link to your privacy policy.

1. In the GitHub repository, click **Settings → Pages**.
2. Under **Build and deployment**: Source = **Deploy from a branch**, Branch = **main**, Folder = **/docs**.
3. Click **Save**. Wait 1–2 minutes.
4. Your privacy policy link is:

   `https://personalhriday-maker.github.io/thela-khata/privacy.html`

   Open it in a browser to check it works. The same text is in `PRIVACY.md` and `docs/privacy.html`.
   Change the contact email in both files if you want a different one.

---

## Part C – Create the upload key (do this once, keep it safe)

Google Play uses this key to recognise that future updates really come from you. You type the passwords
yourself; nobody else needs them. Do **not** save the key inside the project folder.

1. Open PowerShell and run (replace nothing; keytool is part of Java):

   ```powershell
   & "C:\Program Files\Java\jdk-27\bin\keytool.exe" -genkeypair -v -keystore "$HOME\thela-upload-key.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

   - It asks for a keystore password: type a strong password and remember it.
   - "Re-enter new password": type it again.
   - Name/organisation questions: you can type your name or just press Enter for each.
   - It asks for a key password: press **Enter** to use the same password as the keystore.

   This creates the file `C:\Users\hp\thela-upload-key.jks` (that is `$HOME\thela-upload-key.jks`).

2. **Back up the file and the password** in two safe places (for example a pen drive and your Google Drive).
   If you lose the key, you can ask Google Play to reset the upload key (you must have Play App Signing
   enabled, which is the default), but it takes time. If someone else gets the key and password, they can
   upload updates to your app, so keep them private.

3. Turn the key file into one long text line for GitHub:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\thela-upload-key.jks")) | Set-Clipboard
   ```

   This copies the base64 text to your clipboard. Paste it into the GitHub secret `KEYSTORE_BASE64` in Part E.

For reference, the four values you will add as GitHub secrets are:

| Secret name | What to paste |
|---|---|
| `KEYSTORE_BASE64` | the long text line copied above |
| `KEYSTORE_PASSWORD` | the keystore password you typed |
| `KEY_ALIAS` | `upload` |
| `KEY_PASSWORD` | the key password (same as keystore password if you pressed Enter) |

---

## Part D – Create the app on Google Play (do this once)

1. Go to https://play.google.com/console, create a **developer account** (US$25 one-time), complete identity
   verification, and wait until it is approved.
2. Click **Create app**:
   - App name: `StallSathi: Cart Billing`
   - Default language: **English (India) – en-IN**
   - App or game: **App**
   - Free or paid: **Free**
   - Accept the declarations → **Create app**.
3. Fill **App content** (left menu → Policy → App content). Answer truthfully:
   - **Privacy policy:** paste `https://personalhriday-maker.github.io/thela-khata/privacy.html`
   - **App access:** "All functionality is available without special access" (no login is needed; the optional 4-digit PIN lock is only on the phone).
   - **Ads:** "No, my app does not contain ads".
   - **Content rating:** start questionnaire → Category: **Utility / Productivity / Communication / Other**
     (choose the one closest to a shop bookkeeping tool) → answer No to violence, sexuality, language,
     controlled substances, gambling, etc. → save the rating.
   - **Target audience:** choose **18 and over** (not designed for children) → save.
   - **Data safety:** see the answers below.
   - **Government app:** No. **News app:** No. **Health apps:** No.
   - **Financial features:** The app is only a record-keeping/billing notebook. It does not lend money, hold
     money, process payments, or give loans/investments. If a "Financial features" declaration appears, tick
     the option that says the app does not provide any financial features/services. (The UPI QR shown on the
     bill screen only contains the shop's own UPI ID; the app does not process or verify the payment.)
4. **Data safety answers** (left menu → Policy → App content → Data safety):
   - No data goes to the developer. The app has no StallSathi server, no ads, no analytics, and no third-party tracking.
   - The optional Google Drive backup (v1.4.0 and later, updated in v1.4.1) saves `StallSathi-backup.json` in the user's own Google Drive (`drive.file` scope) only after the user turns it on. It uploads over HTTPS after a data change (only if data changed since the last backup), once a day when the app is opened, or when the user taps **Back up now**. Turning off backup clears the cached Google sign-in token on the phone.
   - Fill these answers in Play Console so they match the privacy policy (`docs/privacy.html`):
     - **Does your app collect or share any of the required user data types?** **Yes** (because optional Google Drive backup sends data off the phone to Google Drive).
     - **Is all of the user data collected by your app encrypted in transit?** **Yes** (all Google Drive and OAuth requests use HTTPS).
     - **Do you provide a way for users to request that their data is deleted?** **No developer account/server exists.** Users delete local data inside the app or by clearing app storage/uninstalling, delete `StallSathi-backup.json` from My Drive in Google Drive, and revoke Google access at `https://myaccount.google.com/permissions`.
     - **Data types to select (all Optional, Collected = Yes, Shared = No, Purpose = App functionality):**
       - **Personal info → Name** (Google account name shown in Settings; also customer names if typed for udhaar inside the backup)
       - **Personal info → Email address** (Google account email for Drive backup)
       - **Photos and videos → Photos** (item photos included in the Drive backup file)
       - **Financial info → User payment info** or **Other financial info** (only if you want to be extra transparent about shop bills, expenses, and optional UPI ID in the backup — note the app does not process payments)
       - **App activity / Other app-generated content** (if Play shows a category for user-created records/files: the JSON backup file contains items, bills, stock, expenses, and settings)
     - For **each** selected data type:
       - **Collected or shared?** Select **Collected** only (do **not** tick **Shared**).
       - **Is this data processed ephemerally?** Select **No** (the backup stays in the user's Google Drive until the user deletes it).
       - **Is this data required for your app, or can users choose whether it's collected?** Select **Users can choose whether this data is collected** (Google Drive backup is optional and off by default).
       - **Why is this user data collected?** Tick **App functionality** only.
     - Leave **Location**, **Health & fitness**, **Messages**, **Audio**, **Contacts**, **Calendar**, **Web browsing**, **Device or other IDs**, **App performance / Crash logs** **unticked**.
     - **Important note on the Data safety policy:** Play Console asks whether data is sent off the user's device. Because the app uploads to the user's own Google Drive (`drive.file`), the developer never sees it. Declaring the optional types above keeps the Data safety form consistent with `docs/privacy.html`.
   - Update these answers in Play Console before releasing v1.4.1 (and make sure the live page at `https://personalhriday-maker.github.io/thela-khata/privacy.html` has the updated `docs/privacy.html` after you push).
5. **Store listing** (left menu → Grow → Store presence → Main store listing): copy the text from
   `docs/STORE_LISTING.md`. Upload:
   - App icon: **512 × 512 px** PNG (high-res icon, no transparency needed).
   - Feature graphic: **1024 × 500 px** JPG or 24-bit PNG.
   - Phone screenshots: at least **2** (up to 8), e.g. 1080 × 2340 px PNG/JPG. Take them from the app on a
     phone (Sell, Daily Stock, Dashboard, Analysis, Settings) and blur or avoid any real customer names.
   - App category: **Business** (a simple choice that fits a shop billing tool).
   - Contact email: your email. Privacy policy URL: from Part B.
   - Save.
6. **First release manually.** The Play API cannot create a brand-new app or its first release, so do the
   first upload by hand:
   - Left menu → **Testing → Internal testing** (or Closed testing) → **Create new release**.
   - If asked, accept **Play App Signing** (recommended; Google keeps the app signing key, you keep the
     upload key).
   - Upload the signed `.aab` built from this project. You can build one locally with the same key, or run
     the GitHub workflow once after Part E and download the `.aab` from the workflow run
     (Actions → the run → Artifacts → `thela-khata-...aab`), then upload that file.
   - Add yourself as a tester, roll out, install from the Play link and check the app opens.
   - If Play Console asks for a `versionCode`, it is shown on the workflow run page ("Building 1.0.0 (…)").

**New personal developer accounts (created after 13 Nov 2023):** before you can publish to production, Play
requires a **closed test with at least 12 testers who opted in for 14 days in a row**, then you apply for
production access. Invite about 15 people to allow for dropouts. Rules:
https://support.google.com/googleplay/android-developer/answer/14151465
Create the closed test under **Testing → Closed testing**, add testers by email, and share the opt-in link.
While testing, keep the GitHub variable `PLAY_TRACK` = `alpha` (see Part E). After production access is
approved, change it to `production`.

---

## Part E – Automatic updates from GitHub (do this once)

After this part, every push to `main` builds a signed `.aab` and uploads it to Play. The Play Store then
delivers the update to users like any other app update.

### E1. Create a Google Play service account (lets GitHub upload for you)

1. Go to https://console.cloud.google.com and sign in with the **same Google account you used for Play
   Console**.
2. Top bar → project list → **New project** → name `StallSathi Release` → **Create** → make sure it is
   selected.
3. Left menu → **APIs & Services → Library** → search `Google Play Android Developer API` → open it →
   **Enable**.
4. Left menu → **IAM & Admin → Service accounts** → **Create service account**:
   - Name: `play-publisher` → **Create and continue** → (skip roles) → **Done**.
5. Click the new `play-publisher@...` service account → **Keys** tab → **Add key → Create new key → JSON**.
   A `.json` file downloads to your computer. This is a password-like file: keep it private and never commit it.
   Copy the service account email (looks like `play-publisher@thela-khata-release-xxxx.iam.gserviceaccount.com`).
6. Open https://play.google.com/console → **Users and permissions** → **Invite new users**:
   - Paste the service account email.
   - App permissions: choose **Admin (all permissions)** (or at least allow releases to testing tracks and
     production for `com.thelakhata.app`).
   - **Invite user**.

### E2. Add the secrets and track variable on GitHub

In your GitHub repository: **Settings → Secrets and variables → Actions**.

**Secrets** tab → **New repository secret** (one by one):

| Name | Value |
|---|---|
| `KEYSTORE_BASE64` | long text line copied in Part C step 3 |
| `KEYSTORE_PASSWORD` | your keystore password (Part C) |
| `KEY_ALIAS` | `upload` |
| `KEY_PASSWORD` | your key password (Part C) |
| `PLAY_SERVICE_ACCOUNT_JSON` | open the downloaded JSON file in Notepad, select all, copy, paste here |

**Variables** tab → **New repository variable**:

| Name | Value |
|---|---|
| `PLAY_TRACK` | `internal` for internal testing, `alpha` for closed testing, `beta` for open testing, `production` for all users |

Start with `internal` or `alpha`. Change it to `production` only after Play gives you production access.

### E3. Test the automatic release

1. GitHub repository → **Actions** tab → **Release to Play Store** → **Run workflow** → choose branch
   `main` → **Run workflow**. (Any future push to `main` runs it automatically.)
2. Watch the run. The last step **Upload to Google Play** should turn green. If it fails, open the log: the
   message usually tells you what is missing (a secret, the service account invite, or the track name).
3. The built `.aab` is also kept under the run's **Artifacts** for 30 days, so you can upload it by hand if
   you ever need to.
4. Check Play Console → the chosen track → the new release appears.

The workflow automatically:
- copies the latest `www/` into the Android project (`npx cap sync android`);
- picks a new **versionCode** (minutes since 1 Jan 2020, always increasing);
- reads **versionName** from `package.json` (`"version": "1.1.0"`);
- builds a signed release `.aab` with the upload key;
- uploads it to Play with the release notes "Bug fixes and improvements."

Keep the app version honest: when you release a noticeable new feature, change `"version"` in `package.json`
(for example `1.0.0` → `1.1.0`) in the same push. Every push gets a higher versionCode even if the name stays
the same, and Play accepts that.

---

## Part F – Day-to-day: pushing an update

1. Make the change in the project (for example in `www/index.html` or `www/js/store.js`) and test it in the
   browser preview / on your phone first.
2. If the change is a new feature, optionally bump `"version"` in `package.json`.
3. Run:

   ```powershell
   git add -A
   git commit -m "Describe the change"
   git push
   ```

4. GitHub Actions builds and uploads the update. If `PLAY_TRACK` is `production`, Play reviews the release
   (usually a few hours for an existing app; sometimes longer) and then users get the update through the Play
   Store (auto-update or the Update button). No APK need to be sent to anyone.
5. If a release has a serious problem: Play Console → the release → **Halt rollout** (stops new installs), fix
   the bug, commit and push. The new build gets a higher versionCode automatically.

**Do not:**
- add any server, ads or analytics to this app, or upload data anywhere except the user's own Google Drive
  and only after the user turns on Google Drive backup;
- reuse or lower a versionCode, or upload with a different keystore;
- commit `*.jks`, `keystore.properties`, service-account JSON, or passwords.

**Note for your own phone:** the phone currently has a debug build installed (signed with your computer's
debug key). A Play-signed build cannot be installed over it. Export a backup from the debug app first, then
uninstall it, install the Play build, and import the backup (Settings → Export backup / Import backup).

---

## Quick checklist

- [ ] GitHub account and repository created, code pushed (Part A)
- [ ] GitHub Pages enabled, privacy policy link opens (Part B)
- [ ] Upload key created, backed up in two places, base64 copied (Part C)
- [ ] Play Console account approved, app created, App content + Data safety + Store listing filled (Part D)
- [ ] First `.aab` uploaded to internal/closed testing and installed from Play (Part D6)
- [ ] Service account created and invited in Play Console (Part E1)
- [ ] Five GitHub secrets and `PLAY_TRACK` variable added (Part E2)
- [ ] Workflow test run green, release visible in Play Console (Part E3)
- [ ] Closed test with 12+ testers for 14 days done, production access approved (new personal accounts)
- [ ] `PLAY_TRACK` changed to `production`, push a change, users receive the update
