# SearchNodes Portal — Phase 1

Internal, read-only team portal for SearchNodes order tracking. Reads live from
the existing Google Sheets (CONTROL + Processing) — it never writes to them in
Phase 1, so the current Sheets/Apps Script system stays the source of truth.

## What's in Phase 1

- **Admin-managed accounts, not an email allow-list.** Every account
  (username, password, role(s)) is created by an admin from the in-app
  **Manage Team** panel (`/admin/users`) — no Google sign-in, no editing code
  or env vars to add someone. Passwords are stored as bcrypt hashes in a
  Postgres database (Neon, via Vercel Storage), never in plain text.
- **Multi-role accounts + role switcher.** An account can hold more than one
  role (e.g. an outreacher who also processes). The admin decides, per
  account, whether that person gets a role-switcher in the top bar or always
  lands on one primary role.
- **Personalized URL per person** — after signing in, everyone lands on
  `app.searchnodes.com/u/<their-slug>` (slug auto-generated from their name),
  which shows quick links to whichever views their role(s) grant. Visiting
  someone else's slug always bounces you back to your own — it's cosmetic,
  not a security boundary; the real gate is the server-side role check on
  every page.
- Roles: **admin**, **sales**, **processor**, **outreacher**, **accountant**.
  Dashboard/Orders/Lost Links are admin-only; Sales View is admin+sales;
  Processor View is admin+processor; Outreach and Accounting are thin Phase 1
  placeholders (accounts can be created now, pages fill in later).
- Dashboard (admin): orders by status, revenue/cost/profit/margin, incentives,
  current pay-month totals.
- Sales View: pick sales person + pay month + incentive filter; sales persons
  only ever see their own orders (sell + cost price).
- Processor View: all processing orders, cost price only (sell price and
  profit are never sent to the browser for this role), incentive in PKR.
  Outreacher accounts get the same financial stripping as processor.
- Orders: searchable/filterable running-work list with red "late" age badges,
  orange rows for advance-payment-requested orders, and a "Show finished"
  toggle (finished = Live + client paid + vendor paid).
- Lost Links: display of REMOVED/CHANGED/PAGE DOWN flags and their verdicts
  (verdict-setting itself stays in the Processing sheet until Phase 2).
- Order detail drawer with the full order record, role-appropriate fields only.

Until real Sheets credentials are supplied, order data falls back to
placeholder data. Accounts/login always work for real once the database is
connected, independent of the Sheets credentials.

## Setup

### 1. Team accounts database (Postgres)

In Vercel: Project → Storage → Create Database → **Neon** (Postgres). Connect
it to the project for Production + Preview. Vercel sets `DATABASE_URL`
automatically — the app creates its own `users` table on first use.

The very first time anyone opens the site with zero accounts in the database,
they're sent to `/setup` to create the first admin account. From then on,
every other account is created from `/admin/users` by an admin — there is no
other way in.

### 2. Google Sheets (service account, for reading order data)

1. console.cloud.google.com → create/use a project.
2. Enable "Google Sheets API" (APIs & Services → Library).
3. IAM & Admin → Service Accounts → Create Service Account → Keys → Add key →
   JSON. Download the key file.
   - `client_email` → `SHEETS_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → `SHEETS_SERVICE_ACCOUNT_KEY` (keep the `\n` sequences as
     literal text, don't convert them to real line breaks)
   - Share the CONTROL spreadsheet and the Processing spreadsheet with that
     service account's email as **Viewer**.

### 3. Environment variables

Copy `.env.example` to `.env.local` for local dev, and set the same keys in
Vercel → Project Settings → Environment Variables for production:

- `AUTH_SECRET` — generate with `npx auth secret`
- `DATABASE_URL` — auto-set by Vercel once the Postgres database is connected
- `SHEETS_SERVICE_ACCOUNT_EMAIL`, `SHEETS_SERVICE_ACCOUNT_KEY` — from step 2
- `CONTROL_SPREADSHEET_ID`, `PROCESSING_SPREADSHEET_ID` — the ID in each
  sheet's URL

### 4. Deploy

- Push this repo to GitHub, then import it in Vercel (Add New → Project).
- Add the environment variables above in Vercel.
- Add a CNAME record at your DNS provider: `app` → the target Vercel gives
  you (shown once you add `app.searchnodes.com` as a domain in the Vercel
  project settings).
- Open the live site once — you'll land on `/setup` to create the first admin
  account. Sign in with it, go to **Manage Team**, and create everyone else's
  account there (username + password + role(s)). Send each person their
  username and password directly; there's no email invite flow.

### Local development

```bash
npm install
npm run dev
```

## Notes for Phase 2/3

- `lib/sheets.ts` is the only place that talks to the Sheets API — Phase 2's
  write-back (create/edit orders) extends this file rather than replacing it.
- `lib/users.ts` (accounts, passwords, roles) and `lib/view-filter.ts`
  (field-stripping by role) are the two places that decide who exists and who
  sees what — keep role logic centralized here as new pages are added.
- `lib/business-rules.ts` holds the pay-month, finished-order, and incentive
  rules as pure functions so they can be unit-tested and reused by a future
  write-back layer without duplicating logic.
- Outreacher and Accountant currently have thin placeholder pages
  (`/outreacher`, `/accountant`) — build these out once it's clear what each
  role actually needs to see/do day to day.
