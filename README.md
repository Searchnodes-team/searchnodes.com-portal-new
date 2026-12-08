# SearchNodes Portal — Phase 1

Internal, read-only team portal for SearchNodes order tracking. Reads live from
the existing Google Sheets (CONTROL + Processing) — it never writes to them in
Phase 1, so the current Sheets/Apps Script system stays the source of truth.

## What's in Phase 1

- Google sign-in, restricted to an email allow-list with a role per email
  (admin / sales / processor), enforced server-side.
- Dashboard (admin): orders by status, revenue/cost/profit/margin, incentives,
  current pay-month totals.
- Sales View: pick sales person + pay month + incentive filter; sales persons
  only ever see their own orders (sell + cost price).
- Processor View: all processing orders, cost price only (sell price and
  profit are never sent to the browser for this role), incentive in PKR.
- Orders: searchable/filterable running-work list with red "late" age badges,
  orange rows for advance-payment-requested orders, and a "Show finished"
  toggle (finished = Live + client paid + vendor paid).
- Lost Links: display of REMOVED/CHANGED/PAGE DOWN flags and their verdicts
  (verdict-setting itself stays in the Processing sheet until Phase 2).
- Order detail drawer with the full order record, role-appropriate fields only.

Until real credentials are supplied, the app runs on realistic placeholder
data so every page can be reviewed end-to-end before anything touches the
real sheets.

## Setup

### 1. Google Cloud project (one project covers both auth and Sheets)

1. Go to console.cloud.google.com → create a project (or use an existing one).
2. **Enable the API**: APIs & Services → Library → enable "Google Sheets API".
3. **OAuth client** (for sign-in): APIs & Services → Credentials → Create
   Credentials → OAuth client ID → Web application.
   - Authorized redirect URI: `https://app.searchnodes.com/api/auth/callback/google`
     (and, while testing on the Vercel-given `*.vercel.app` URL before DNS is
     live, that URL's equivalent too).
   - Copy the Client ID and Client Secret into `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.
4. **Service account** (for reading Sheets): IAM & Admin → Service Accounts →
   Create Service Account → Keys → Add key → JSON. Download the key file.
   - From the JSON file: `client_email` → `SHEETS_SERVICE_ACCOUNT_EMAIL`,
     `private_key` → `SHEETS_SERVICE_ACCOUNT_KEY` (keep the `\n` sequences as
     literal text, don't convert them to real line breaks).
   - Share the CONTROL spreadsheet and the Processing spreadsheet with that
     service account's email as **Viewer**.

### 2. Environment variables

Copy `.env.example` to `.env.local` for local dev, and set the same keys in
Vercel → Project Settings → Environment Variables for production:

- `AUTH_SECRET` — generate with `npx auth secret`
- `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` — from step 1
- `SHEETS_SERVICE_ACCOUNT_EMAIL`, `SHEETS_SERVICE_ACCOUNT_KEY` — from step 1
- `CONTROL_SPREADSHEET_ID`, `PROCESSING_SPREADSHEET_ID` — the ID in each
  sheet's URL

### 3. Allow-list

Edit `src/lib/allowlist.ts` and list every team email with its role (and, for
sales persons, the exact name used in the "Sales person" column so their
orders filter correctly).

### 4. Deploy

- Push this repo to GitHub, then import it in Vercel (Add New → Project).
- Add the environment variables above in Vercel.
- Add a CNAME record at your DNS provider: `app` → the target Vercel gives
  you (shown once you add `app.searchnodes.com` as a domain in the Vercel
  project settings).

### Local development

```bash
npm install
npm run dev
```

## Notes for Phase 2/3

- `lib/sheets.ts` is the only place that talks to the Sheets API — Phase 2's
  write-back (create/edit orders) extends this file rather than replacing it.
- `lib/allowlist.ts` and `lib/view-filter.ts` are the two places that decide
  who sees what — keep role logic centralized here as new pages are added.
- `lib/business-rules.ts` holds the pay-month, finished-order, and incentive
  rules as pure functions so they can be unit-tested and reused by a future
  write-back layer without duplicating logic.
