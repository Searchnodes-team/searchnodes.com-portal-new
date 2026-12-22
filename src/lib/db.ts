import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * Single shared SQL tag for the whole app, backed by the Neon Postgres
 * database Vercel provisioned for this project (DATABASE_URL env var).
 *
 * Usage: `const rows = await sql\`select * from users where username = ${username}\`;`
 * — always use the tagged-template form so values are parameterized (never
 * string-concatenate user input into a query).
 *
 * Built lazily (on first real query) rather than at module load, so build
 * steps that merely import this file — without ever running a query, and
 * without DATABASE_URL set yet (e.g. a local build before `vercel env pull`)
 * — don't fail just from importing it.
 */
let client: NeonQueryFunction<false, false> | null = null;

function getClient(): NeonQueryFunction<false, false> {
  if (client) return client;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. This project needs a Postgres database connected " +
        "(Vercel Storage tab -> Neon) for team accounts to work."
    );
  }
  client = neon(url);
  return client;
}

export const sql: NeonQueryFunction<false, false> = ((...args: Parameters<NeonQueryFunction<false, false>>) =>
  getClient()(...args)) as NeonQueryFunction<false, false>;

/**
 * Creates the users table if it doesn't exist yet. Safe to call on every
 * cold start — CREATE TABLE IF NOT EXISTS is a no-op once it's there.
 */
export async function ensureSchema(): Promise<void> {
  // gen_random_uuid() lives in pgcrypto on some Postgres versions; make sure
  // it's available before relying on it as a column default.
  await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`;
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      roles TEXT[] NOT NULL,
      allow_role_switch BOOLEAN NOT NULL DEFAULT false,
      sales_person_name TEXT,
      can_view_cost_price BOOLEAN NOT NULL DEFAULT false,
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // The table above may already have existed (pre-dating this column) in a
  // database that was provisioned before this feature — add it if missing
  // rather than requiring a manual migration.
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS can_view_cost_price BOOLEAN NOT NULL DEFAULT false`;

  // Order overrides: edits made inside the portal (status, invoices) for an
  // order that otherwise still lives in the CONTROL Google Sheet. Keyed by
  // the sheet's own Order ID. This is the beginning of moving order data off
  // the Sheet and into the portal's own database — the Sheet stays
  // untouched and these values take priority whenever they're set.
  await sql`
    CREATE TABLE IF NOT EXISTS order_overrides (
      order_id TEXT PRIMARY KEY,
      processing_status TEXT,
      invoice_to_client TEXT,
      invoice_from_vendor TEXT,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // Processor-owned fields, same pattern as above: added after the table
  // already existed in production, so ADD COLUMN IF NOT EXISTS rather than a
  // destructive migration. Covers the rest of the Processing sheet's columns
  // (vendor details, cost price, vendor payment/invoice, live link, writing
  // status, processor notes) so a processor can update everything here that
  // they used to update in the Sheet.
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS vendor_name TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS vendor_contact TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS deal_type TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS cost_price NUMERIC`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS payment_to_vendor TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS live_url TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS live_date TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS writing TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS processor_notes TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS link_status TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS last_link_check TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS link_check_note TEXT`;

  // Sales-owned fields: lets a sales person correct their own order's details
  // after creation, and lets sales/accountant mark a client payment received
  // (auto-stamping client_paid_date, same pattern as the Live-date auto-stamp).
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS client TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS website TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS link_type TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS target_url TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS anchor_text TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS client_article_details TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS sales_notes TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS sell_price NUMERIC`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS payment_from_client TEXT`;
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS client_paid_date TEXT`;
  // Soft-delete flag: the Sheet itself is read-only, so a Sheet-sourced order
  // can't actually be removed — this hides it everywhere in the portal
  // instead. A portal-created order (portal_orders) is hard-deleted instead.
  await sql`ALTER TABLE order_overrides ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT false`;

  // Orders created directly in the portal by a sales person (order ID is
  // auto-generated), rather than imported from the CONTROL Google Sheet.
  // Mirrors the Order shape 1:1 so getOrders() can merge these in alongside
  // Sheet rows with no special-casing; order_overrides still layers on top
  // of these the same way it does for Sheet-sourced orders.
  await sql`
    CREATE TABLE IF NOT EXISTS portal_orders (
      order_id TEXT PRIMARY KEY,
      order_date TEXT NOT NULL,
      sales_person TEXT NOT NULL,
      client TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      link_type TEXT NOT NULL DEFAULT '',
      target_url TEXT NOT NULL DEFAULT '',
      anchor_text TEXT NOT NULL DEFAULT '',
      client_article_details TEXT NOT NULL DEFAULT '',
      sell_price NUMERIC NOT NULL DEFAULT 0,
      processor TEXT NOT NULL DEFAULT '',
      processing_status TEXT NOT NULL DEFAULT 'Not started',
      deal_type TEXT NOT NULL DEFAULT '',
      vendor_name TEXT NOT NULL DEFAULT '',
      vendor_contact TEXT NOT NULL DEFAULT '',
      cost_price NUMERIC NOT NULL DEFAULT 0,
      live_url TEXT NOT NULL DEFAULT '',
      live_date TEXT,
      processor_notes TEXT NOT NULL DEFAULT '',
      sales_status TEXT NOT NULL DEFAULT 'New',
      sales_notes TEXT NOT NULL DEFAULT '',
      profit NUMERIC NOT NULL DEFAULT 0,
      month TEXT NOT NULL DEFAULT '',
      incentive_pkr NUMERIC NOT NULL DEFAULT 0,
      age_days INTEGER NOT NULL DEFAULT 0,
      last_updated TEXT NOT NULL DEFAULT '',
      invoice_from_vendor TEXT NOT NULL DEFAULT '',
      payment_to_vendor TEXT NOT NULL DEFAULT 'Pending',
      payment_from_client TEXT NOT NULL DEFAULT 'Pending',
      invoice_to_client TEXT NOT NULL DEFAULT '',
      incentive_paid TEXT NOT NULL DEFAULT 'Not paid',
      admin_check TEXT NOT NULL DEFAULT '',
      admin_note TEXT NOT NULL DEFAULT '',
      link_status TEXT NOT NULL DEFAULT '',
      last_link_check TEXT,
      link_check_note TEXT NOT NULL DEFAULT '',
      writing TEXT NOT NULL DEFAULT 'Not started',
      sales_incentive_percent NUMERIC NOT NULL DEFAULT 0,
      sales_incentive_usd NUMERIC NOT NULL DEFAULT 0,
      sales_incentive_status TEXT NOT NULL DEFAULT '',
      sales_incentive_paid_pkr NUMERIC NOT NULL DEFAULT 0,
      pkr_rate_used NUMERIC NOT NULL DEFAULT 0,
      sales_payout_month TEXT NOT NULL DEFAULT '',
      client_paid_date TEXT,
      sales_month TEXT NOT NULL DEFAULT '',
      sales_incentive_paid_flag TEXT NOT NULL DEFAULT 'Not paid',
      processor_incentive_paid_flag TEXT NOT NULL DEFAULT 'Not paid',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Public client-facing catalog (advertiser.searchnodes.com): the website
  // inventory shown to clients. No real inventory source is connected yet
  // (the plan is to read it from Ahmad's Google Sheet, same read-only
  // pattern as Orders) — this table holds a seeded/mock catalog for now so
  // the feature is fully usable, and swapping in the real Sheet later only
  // touches catalog.ts, not any of the client-facing pages or the request
  // flow built on top of it.
  await sql`
    CREATE TABLE IF NOT EXISTS catalog_sites (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      domain TEXT NOT NULL,
      niche TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      da INTEGER NOT NULL DEFAULT 0,
      dr INTEGER NOT NULL DEFAULT 0,
      traffic INTEGER NOT NULL DEFAULT 0,
      price NUMERIC NOT NULL DEFAULT 0,
      turnaround_days INTEGER NOT NULL DEFAULT 5,
      available BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // One client's order request from the public catalog. token is the
  // unguessable id the client's own tracking/chat link is built from (no
  // login — the link itself is the credential, same idea as a payment
  // receipt link). assigned_to is a team member's name (sales person) an
  // admin has routed this lead to; null until assigned.
  await sql`
    CREATE TABLE IF NOT EXISTS client_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      token TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New',
      assigned_to TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Links this request to its rows in the internal Orders sheet, so the
  // client portal can show real Live Links / Billing data once an order is
  // actually placed. Deliberately NOT auto-matched by name/email — the
  // Sheet's "Client" column is free text typed by sales, and a wrong guess
  // here would show one client another client's invoices or live links. An
  // admin sets this explicitly (see assignClientRequestSheetNameAction)
  // after confirming the exact "Client" value for that account in the Sheet.
  await sql`ALTER TABLE client_requests ADD COLUMN IF NOT EXISTS sheet_client_name TEXT`;

  // The site(s) a client selected for one request. Site details are
  // snapshotted at request time (domain/niche/da/dr/price as shown when they
  // picked it) rather than joined live from catalog_sites, so a request
  // still reads correctly even if the catalog changes or that row is later
  // removed.
  await sql`
    CREATE TABLE IF NOT EXISTS client_request_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_id UUID NOT NULL REFERENCES client_requests(id) ON DELETE CASCADE,
      domain TEXT NOT NULL,
      niche TEXT NOT NULL DEFAULT '',
      da INTEGER NOT NULL DEFAULT 0,
      dr INTEGER NOT NULL DEFAULT 0,
      price NUMERIC NOT NULL DEFAULT 0,
      target_url TEXT NOT NULL DEFAULT '',
      anchor_text TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // A simple two-way message thread per request — the client (via their
  // tracking link, no account) and whichever sales person/admin it's
  // assigned to.
  await sql`
    CREATE TABLE IF NOT EXISTS client_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_id UUID NOT NULL REFERENCES client_requests(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS vendor_submissions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      domain TEXT NOT NULL,
      niche TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      da INTEGER NOT NULL DEFAULT 0,
      dr INTEGER NOT NULL DEFAULT 0,
      traffic INTEGER NOT NULL DEFAULT 0,
      asking_price NUMERIC NOT NULL DEFAULT 0,
      turnaround_days INTEGER NOT NULL DEFAULT 5,
      contact_name TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending',
      reviewed_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
}
