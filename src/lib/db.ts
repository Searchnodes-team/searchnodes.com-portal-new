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
}
