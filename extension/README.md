# GoChance — application autofill (Chrome)

Fills the **empty** fields of an application form with the data from your GoChance
“Application data” page: name, email, phone, city, citizenship, school, average grade,
test scores.

What it never does:

- press Submit or any other button, create accounts or sign in;
- touch password, payment (`cc-*`), one-time-code, hidden or file fields;
- overwrite a field that already has text;
- change anything on GoChance: the key can only read your data.

## Install

1. Unzip the archive into a folder.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Press **Load unpacked** and pick the folder.
4. On the site, *Application data → Chrome extension → Create a key*, copy the key and paste
   it into the extension.

Works in Chrome (and Chromium browsers) on a computer only; not in Telegram, not on phones.
Revoke a key on the same page at any time.

## Files

- `match.js` — which profile value belongs in a field (tested in `tests/extension.test.ts`);
- `fill.js` — finds fields on the page and fills them;
- `popup.*` — the key and the “Fill this page” button;
- `config.js` — the site address, written in when the archive is downloaded.
