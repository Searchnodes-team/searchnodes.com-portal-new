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
}
