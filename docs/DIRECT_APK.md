# Give StallSathi to users as a direct APK download (no Google Play fee)

This guide uses GitHub Releases. GitHub is free. You do not pay the US$25 Google Play fee.

## What happens on every push

The workflow `.github/workflows/release.yml` does this on every push to `main` that changes the app:

1. Builds a signed release APK with your upload key (the same key used for Play).
2. Attaches it to a new GitHub Release as `StallSathi-<version>.apk`.
3. Also keeps a copy under the run's **Artifacts** for 30 days.

It uses the same four secrets as before: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
You do not need `PLAY_SERVICE_ACCOUNT_JSON` or `PLAY_TRACK` for this.

## Get the download link

1. Push a change to `main`, or open **Actions → Release APK → Run workflow**.
2. Wait for the run to finish green.
3. Open the **Releases** page of the repository:

   `https://github.com/personalhriday-maker/thela-khata/releases`

4. Latest release shows the file `StallSathi-1.1.0.apk`. Right-click **Copy link** on the file.
5. Share the link on WhatsApp, or put it on your website. Users open the link on the phone and tap the file.

## What the user does on the phone

1. Open the link and download the APK.
2. Tap the downloaded file.
3. Android asks to allow **Install unknown apps** for the browser or file manager. Turn it on, then tap **Install**.
4. Play Protect may warn that the app is from outside Play. Tap **Install anyway**.
5. Open StallSathi and use it. No internet is needed.

## Updates

A new build gets a higher versionCode, so the user can install it over the old app and keep all data.
The user must download the new APK again. The app does not check for updates.

## Same key, no conflict with Play later

The APK uses the same upload key as the Play build. If you move to Google Play later, keep this key.
If a phone has the direct APK installed, uninstall it before installing the Play version (the Play version is
re-signed by Google when you use Play App Signing). Export a backup first, then import it after install.

## Remember

- Never add `INTERNET` permission for this. The app stays offline and clean.
- Never commit the keystore or passwords. They stay in GitHub Secrets only.
