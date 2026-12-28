# Thela Khata

Billing and accounts app for Indian roadside cart sellers. Goal: an Android APK that works fully offline.

## Starting point
`www/index.html` in this folder is the working web version. Keep its screens, light theme, left navigation and behaviour.

## Stack
- Capacitor (Android) wrapping the existing HTML, CSS and JavaScript
- SQLite on the phone via `@capacitor-community/sqlite` as the main database
- No CDN or web fonts at run time: bundle the QR library and fonts locally

## Data
Tables: items, sales, expenses, settings. Columns as used in `www/index.html` (items also has `img`).
- Store money so that totals never pick up rounding errors (integer paise)
- Add a schema version and migrations so app updates never lose data
- Replace `google.script.run` and `localStorage` with one data module

## Required
- Every feature works in airplane mode
- Export and import a backup file (all tables, including photos)
- Handle the Android back button
- Large touch targets, fast on low-cost phones

## Later (do not build yet)
Optional sync to Google Sheets when online, through an Apps Script endpoint protected by a per-user secret.

## How to work
Plan first. Build in small steps and test each one. Never commit the signing keystore or passwords.

## Release
Follow `docs/PLAY_STORE.md`. `google-sheets/` is for reference only.
