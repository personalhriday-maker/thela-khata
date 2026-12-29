# StallSathi – Privacy Policy

**Last updated: 29 December 2026**

StallSathi is a billing and accounts app for roadside cart sellers. It is designed to work fully offline, and **all of your shop data stays on your own phone**.

The app also has an **optional Google Drive backup**. Your data is uploaded to your own Google Drive only when you turn on this backup. If you do not turn it on, nothing is uploaded.

## What data the app stores

To do its job, the app saves the information you type into it on your phone's private storage:

- Shop name and UPI ID (if you enter them)
- Items: name, selling price, cost price, stock count, unit (pcs, cups, plate, etc.), and item photos you add
- Bills (sales), bill items, payment type (Cash / UPI / Udhaar), and customer names you enter for udhaar
- Stock records (opening stock, stock added, stock sold, cancelled bills)
- Expenses, including fixed expenses that repeat daily or monthly
- Receipts and payments recorded against bills
- App lock and account (optional): your 4-digit PIN (kept only as a one-way hash), and the name and Google email you type in.
- Google Drive backup (optional, only if you turn it on): your Google account email, name and the time of the last backup. The Google sign-in token is kept only in the app's memory and is never saved on the phone.

This data is kept in a private database inside the app. Other apps cannot read it.

## Optional Google Drive backup

You can turn on Google Drive backup in **Settings → ☁️ Google Drive backup**.

- **Sign in with Google.** When you tap **Sign in with Google & turn on backup**, Google asks you to sign in and to allow StallSathi to create and use the backup file it saves in your Google Drive (the `drive.file` permission) and your basic profile (name and email). The app cannot see or open any other files in your Google Drive.
- **What is uploaded.** The app makes a backup file named `StallSathi-backup.json` with your shop data: items and photos, bills, stock records, receipts, expenses and settings. It uploads that file to your own Google Drive, in My Drive. You can see this file in the Google Drive app or on drive.google.com.
- **When it is uploaded.** Only when you turn on backup. After that, the app uploads again automatically shortly after your data changes (if your data changed since the last backup and the internet is available), once a day when the app is opened, and when you tap **Back up now**. If you are offline, the backup waits and the app keeps working normally. To upload again on a later day, the phone must have internet and the app must be opened. If Google asks you to sign in again, tap **Back up now**.
- **Uninstalling the app.** Uninstalling the app deletes the data on your phone, but it does not delete `StallSathi-backup.json` from your Google Drive. Install the app again (or install it on a new phone), open **Restore from Google Drive** and sign in with the same Google account to get your data back.
- **Restore on a new phone.** Install StallSathi, open **Settings → ☁️ Google Drive backup → Restore from Google Drive**, and sign in with the same Google account. This replaces all data on the phone with the Drive backup.
- **Turn it off.** Tap **Turn off Google Drive backup**. The app stops uploading from this phone and clears its cached Google sign-in token on this phone. It does not delete the backup that is already in your Google Drive. To delete that backup, see **Deleting your data** below.
- **Who can see the backup.** The backup is stored in your own Google Drive and is controlled by your Google account. The developer of StallSathi never receives a copy and cannot read it. The backup file is not separately encrypted by the app, so keep your Google account safe.
- **Google's role.** Google sign-in and Google Drive storage are provided by Google under Google's own privacy policy.

## What the app does NOT do

- **No StallSathi account or server.** The app has no sign-up and no StallSathi server. It does not collect or store your data on any server run by the developer.
- **No automatic cloud upload.** Nothing is uploaded unless you turn on Google Drive backup. When backup is off, the app does not send your shop data anywhere.
- **No analytics, tracking, or advertising.** There are no ads, no trackers, and no third-party analytics tools.
- **No sharing with anyone.** We do not collect, sell, rent, or share your data, because we never receive it.

## Backups and sharing

The app has **Export backup** and **Import backup** buttons in Settings. Export creates a backup file on your phone with all your data (including item photos). You choose where that file goes using Android's own share/save sheet (for example, save it to Files, or send it to yourself). That file is under your control. Keep it safe, because anyone who has the file can read its contents.

Separately, if you turn on **Google Drive backup**, the app also uploads that backup file to your own Google Drive as described above.

## Deleting your data

- You can delete items, expenses, and cancel bills inside the app.
- Clearing the app's storage in Android Settings, or uninstalling the app, removes the app's database from your phone.
- If Google Drive backup is on, turn it off in Settings. This stops uploads, but the backup already in Google Drive stays there.
- To delete the backup from Google Drive: open https://drive.google.com (or the Google Drive app), find the file **StallSathi-backup.json** in **My Drive**, and delete it (move it to trash, then empty the trash). The backup is your own file, so you can delete it like any other file.
- To stop the app from using your Google account at all, remove its access at https://myaccount.google.com/permissions. This stops access, but it does not delete the backup file in your Google Drive.
- Uninstalling the app deletes the data on the phone, so export a backup or turn on Google Drive backup first if you want to keep it.

## Permissions

- **Internet:** used to check GitHub for app updates, and for Google Drive backup only when you turn it on. Billing, stock, udhaar, expenses and analysis work without internet.
- **Photos:** adding an item photo uses Android's photo picker, which only gives the app the single picture you choose.
- **Sharing a backup file:** exports use Android's share sheet, which only shares the file you asked to export.
- The app asks for no contacts, location, microphone or camera permission.

## Children's privacy

The app is a shop bookkeeping tool and is not directed at children. It does not collect any personal data from anyone, including children.

## Changes to this policy

If a future version of the app changes how it handles data, this policy will be updated before that version is released, and the date at the top will change.

## Contact

If you have any questions about this privacy policy, write to:

**personalhriday@gmail.com**
