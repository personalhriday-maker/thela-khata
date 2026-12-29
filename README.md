# StallSathi

Offline billing, stock, udhaar, expenses and profit app for roadside cart sellers in India.
Built with Capacitor (Android WebView) + plain HTML/JS and SQLite on the phone. **All data stays on the user's phone by default** — no StallSathi account, no ads, no tracking. An optional Google Drive backup uploads a backup file to the user's own Drive only when the user turns it on.

## Features

- **Sell**: tap items to bill, Cash / UPI / Udhaar, offline UPI QR from the shop's own UPI ID, change helper, saved bills log, cancel bill (stock returns automatically).
- **Settings → Items**: simple form — name, sell price, cost price, **✅ Record in stock / 🚫 Don't record**, stock unit (pcs, nos, cups, kg…), opening stock, optional selling unit + conversion (e.g. 1 plate = 6 pcs), photo, live profit hint.
- **Daily Stock**: add today's stock for items that record stock; cost is updated; stock shows on Sell.
- **Dashboard**: Cash / UPI / Udhaar for the picked day, udhaar collected, today's profit (sales − cost − expenses) and all-days profit.
- **Analysis**: weekly / monthly sales, best-selling items with profit, expenses by type, average per day, best day.
- **Udhaar**: unpaid customer list with "Got cash" / "Got UPI".
- **Expense**: daily expenses and fixed expenses that repeat every day or every month (counted automatically, split by day for partial months).
- **Donation**: maker name, Instagram, support email, UPI ID and offline UPI QR for donations.
- **Backup**: export / import one JSON file with all tables including photos. Optional **Google Drive backup**: sign in with Google, save `StallSathi-backup.json` in My Drive, upload again after each change and once a day, and restore it on a new phone (or after uninstall) with the same account (see `docs/GOOGLE_DRIVE.md`).
- **Account & app lock**: optional 4-digit PIN (asked when the app opens and after 1 minute in the background; saved as a salted hash in the local database), local Google account name/email shown on the home screen, and developer credit.
- **Offline**: fonts and QR library bundled locally; Android back button closes a form, then returns to Sell, then minimises the app.

## Project layout

```
www/                         Web app (UI + data module)
  index.html                 All screens (light theme, left navigation)
  js/store.js                One data module: SQLite adapter on phone, localStorage in browser preview
  js/qrcode.min.js           Bundled QR library (qrcodejs, MIT)
  assets/fonts/              Bundled Outfit font (woff2)
  js/qrcode.LICENSE.txt      QR library licence
android/                     Capacitor Android project
  app/build.gradle           Version + release signing from env / keystore.properties
  app/src/main/AndroidManifest.xml   INTERNET permission (update check + optional Google Drive backup only)
.github/workflows/release.yml      Push to main → signed .apk → GitHub Release
docs/DIRECT_APK.md           How users download the APK directly from GitHub
docs/PLAY_STORE.md           Step-by-step Google Play publishing guide
docs/GOOGLE_DRIVE.md         One-time Google Cloud setup for Google Drive backup
docs/STORE_LISTING.md        Store text, graphics sizes, Data safety answers
docs/privacy.html            Privacy policy web page (for GitHub Pages)
PRIVACY.md                   Privacy policy (Markdown)
capacitor.config.json        appId com.thelakhata.app, appName StallSathi, webDir www
package.json                 Web dependencies and scripts; "version" = Play versionName
```

## Data and schema

- SQLite database `thela_khata` via `@capacitor-community/sqlite`; browser preview uses `localStorage` key `thela_khata_web_v1`.
- Money is stored as integer paise. Stock quantities are numbers (up to 3 decimals).
- Tables: `meta, items, sales, sale_items, stock_moves, receipts, expenses, settings`.
- Schema version 4 with step-by-step migrations in `store.js` (`migrateTo2/3/4`), so app updates never lose data.
  - v2: fixed expenses (`kind`, `freq`)
  - v3: stock/selling units (`items.pack/unit/base_unit`, `sale_items.pack/unit`)
  - v4: `items.track_stock` (1 = record in stock, 0 = don't record)

## Local development

Requirements: Node.js 20+, Java 21, Android SDK (platform 37) / Android Studio.

```powershell
npm install
npm run sync          # npx cap sync android  (copies www/ into android)
npm run build:debug   # android/gradlew.bat assembleDebug
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

Browser preview (no phone needed): serve the `www` folder with any static server (disable caching while
testing) and open `index.html`. In preview the data module stores everything in `localStorage`; clear
`thela_khata_web_v1` to start again with sample data.

## Releasing an update

See **[docs/PLAY_STORE.md](docs/PLAY_STORE.md)** for the one-time setup (GitHub, privacy policy page, upload
key, Play Console, service account, GitHub secrets). After that:

1. Change the app and test it.
2. Optionally bump `"version"` in `package.json` (this becomes the Play `versionName`; the `versionCode` is
   generated automatically in the workflow and always increases).
3. `git add -A && git commit -m "..." && git push`

GitHub Actions builds a signed release `.aab` and uploads it to the Play track set in the repository variable
`PLAY_TRACK` (`internal`, `alpha`, `beta` or `production`). Users receive the update from the Play Store.

Never commit `*.jks`, `*.keystore`, `keystore.properties`, service-account JSON files or passwords — they are
listed in `.gitignore`.
