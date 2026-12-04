# Y2K LIFE

A mobile-first personal finance app for everyday spending and income, receipt scanning, voice entry, kids' savings goals, saved-card references and business meeting notes. Built with React, TypeScript and Vite. **All data stays in your browser.** There is no server and no account, and nothing connects to a bank.

## Run it

```bash
npm install
npm run dev        # start the dev server (http://localhost:5173)
npm run build      # type-check and build to dist/
npm run preview    # serve the built app
npm test           # unit tests (Vitest)
npm run typecheck  # TypeScript only
```

Node 18 or newer is recommended. To use the camera and microphone on a phone, open the app over HTTPS or on `localhost`, because browsers block both on plain-HTTP addresses. The app can be added to a phone's home screen; a web manifest and icons are included.

## Features

| Area | What it does |
| --- | --- |
| **Dashboard** | Shows the balance (opening balance + all income − all spending), plus income, spending, money left over, cash on hand and business vs personal for any month. Also a 6-month income-vs-spending chart, a category breakdown (tap a category to see its transactions), savings progress, recent activity and open meeting action items. |
| **Income & expenses** | Add, edit and delete entries with amount, type, date, category, merchant/source, payment method, personal/business and notes. Search the list, and filter by type, month, category, fund and payment method. |
| **Scan receipt** | Take a photo (the phone camera, or a webcam on desktop) or upload an image. Text is read **on your device** with [tesseract.js](https://github.com/naptha/tesseract.js). The app picks out the merchant, date, total and line items, and you review them in an editable form before saving. If reading fails, the app says so plainly and you can enter the details by hand. You can also skip the photo and enter a receipt manually. |
| **Talk** | Speak or type in plain words, such as “Spent 24 dollars on lunch today” or “Got $20 from Marcus, add it to business cash”. The app fills in an editable form, and nothing is saved until you confirm. A meeting mode splits dictated notes into a title, attendees, notes and action items. |
| **Kids' future** | Create savings goals with a child's name, target amount, target date, starting balance and an optional assumed growth rate. Record contributions, track progress and see an **estimated** monthly amount needed to reach the goal. This is an estimate, not financial advice. |
| **Saved cards** | A reference list of nicknames, issuers, card types and **last 4 digits only**. The app blocks full card numbers (including pasted ones), CVV codes, PINs and login details in every field, including restored backups. It cannot make payments. |
| **Meetings** | Create, edit, search and delete meetings with date and time, attendees, notes and action items. You can tick action items off, dictate notes, and filter to meetings with open items. |
| **Settings** | Currency (USD by default; changing it only changes the label, it does not convert amounts), opening balance and custom categories. You can also load or remove sample data, download or restore a JSON backup, and reset all data. A confirmation is required before anything is deleted. |

## Browser and integration limits

- **Speech recognition** uses the browser's Web Speech API. It works in Chrome, Edge and Safari (desktop and mobile) but not in Firefox. In Chrome, the audio is processed by the browser vendor's speech service, so it needs an internet connection. When voice isn't available, the app says so, and typing always works.
- **Receipt OCR** downloads the tesseract engine and English language data (about 10 MB) from a public CDN the first time you scan; the browser caches it after that. Photos themselves are never uploaded or stored. Accuracy depends on the photo: crumpled, faded or angled receipts may need correcting by hand, and the review form is always shown.
- **Storage** is `localStorage` in the current browser and device. Clearing site data deletes it, and other devices don't see it. Use **Settings → Download backup** to keep a copy.
- **No bank or payment connections.** Balances only reflect what you enter.
- Headings use the Audiowide and Exo 2 fonts from Google Fonts. Offline, the app falls back to system fonts.

## Project layout

```
src/
  lib/         pure logic + tests: formatting, speech & receipt parsing, savings estimate, card safety, storage, stats, OCR loader
  state/       types, reducer and the React store (persists to localStorage)
  hooks/       hash routing, speech recognition
  components/  layout, forms, charts, dialogs/toasts, mic button
  pages/       Dashboard, Transactions, Scan, Talk, Savings, Cards, Meetings, Settings
```
