import bcrypt from "bcryptjs";
import { sql, ensureSchema } from "./db";
import type { Role, TeamUser } from "./types";

const SALT_ROUNDS = 10;

// Row shape as it comes back from Postgres (snake_case columns).
interface UserRow {
  id: string;
  slug: string;
  name: string;
  username: string;
  password_hash: string;
  roles: string[];
  allow_role_switch: boolean;
  sales_person_name: string | null;
  can_view_cost_price: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
}

function rowToUser(row: UserRow): TeamUser {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    username: row.username,
    passwordHash: row.password_hash,
    roles: row.roles as Role[],
    allowRoleSwitch: row.allow_role_switch,
    salesPersonName: row.sales_person_name ?? undefined,
    canViewCostPrice: row.can_view_cost_price,
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "user";
}

/** Generates a unique slug from a display name (e.g. "Ali" -> "ali", or "ali-2" if taken). */
async function generateUniqueSlug(name: string): Promise<string> {
  await ensureSchema();
  const base = slugify(name);
  let candidate = base;
  let n = 2;
  for (;;) {
    const existing = await sql`SELECT 1 FROM users WHERE slug = ${candidate} LIMIT 1`;
    if (existing.length === 0) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

export async function listUsers(): Promise<TeamUser[]> {
  await ensureSchema();
  const rows = (await sql`SELECT * FROM users ORDER BY created_at ASC`) as unknown as UserRow[];
  return rows.map(rowToUser);
}

export async function getUserByUsername(username: string): Promise<TeamUser | null> {
  await ensureSchema();
  const normalized = username.trim().toLowerCase();
  const rows = (await sql`
    SELECT * FROM users WHERE lower(username) = ${normalized} LIMIT 1
  `) as unknown as UserRow[];
  return rows[0] ? rowToUser(rows[0]) : null;
}

export async function getUserBySlug(slug: string): Promise<TeamUser | null> {
  await ensureSchema();
  const rows = (await sql`SELECT * FROM users WHERE slug = ${slug} LIMIT 1`) as unknown as UserRow[];
  return rows[0] ? rowToUser(rows[0]) : null;
}

export async function getUserById(id: string): Promise<TeamUser | null> {
  await ensureSchema();
  const rows = (await sql`SELECT * FROM users WHERE id = ${id} LIMIT 1`) as unknown as UserRow[];
  return rows[0] ? rowToUser(rows[0]) : null;
}

export interface CreateUserInput {
  name: string;
  username: string;
  password: string;
  roles: Role[];
  allowRoleSwitch: boolean;
  salesPersonName?: string;
  canViewCostPrice?: boolean;
}

export async function createUser(input: CreateUserInput): Promise<TeamUser> {
  await ensureSchema();
  const slug = await generateUniqueSlug(input.name);
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const rows = (await sql`
    INSERT INTO users (slug, name, username, password_hash, roles, allow_role_switch, sales_person_name, can_view_cost_price)
    VALUES (
      ${slug},
      ${input.name},
      ${input.username.trim()},
      ${passwordHash},
      ${input.roles},
      ${input.allowRoleSwitch},
      ${input.salesPersonName ?? null},
      ${input.canViewCostPrice ?? false}
    )
    RETURNING *
  `) as unknown as UserRow[];
  return rowToUser(rows[0]);
}

export interface UpdateUserInput {
  name?: string;
  username?: string;
  /** Only provide this when the admin is actually resetting the password. */
  password?: string;
  roles?: Role[];
  allowRoleSwitch?: boolean;
  salesPersonName?: string | null;
  canViewCostPrice?: boolean;
  active?: boolean;
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<TeamUser | null> {
  await ensureSchema();
  const existing = await getUserById(id);
  if (!existing) return null;

  const passwordHash = input.password ? await bcrypt.hash(input.password, SALT_ROUNDS) : existing.passwordHash;

  const rows = (await sql`
    UPDATE users SET
      name = ${input.name ?? existing.name},
      username = ${input.username?.trim() ?? existing.username},
      password_hash = ${passwordHash},
      roles = ${input.roles ?? existing.roles},
      allow_role_switch = ${input.allowRoleSwitch ?? existing.allowRoleSwitch},
      sales_person_name = ${input.salesPersonName === undefined ? existing.salesPersonName ?? null : input.salesPersonName},
      can_view_cost_price = ${input.canViewCostPrice ?? existing.canViewCostPrice},
      active = ${input.active ?? existing.active},
      updated_at = now()
    WHERE id = ${id}
    RETURNING *
  `) as unknown as UserRow[];
  return rows[0] ? rowToUser(rows[0]) : null;
}

export async function deleteUser(id: string): Promise<void> {
  await ensureSchema();
  await sql`DELETE FROM users WHERE id = ${id}`;
}

/** Verifies a login attempt. Returns the user if username/password match and the account is active. */
export async function verifyLogin(username: string, password: string): Promise<TeamUser | null> {
  const user = await getUserByUsername(username);
  if (!user || !user.active) return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  return ok ? user : null;
}

export async function usernameTaken(username: string, excludeId?: string): Promise<boolean> {
  await ensureSchema();
  const normalized = username.trim().toLowerCase();
  const rows = excludeId
    ? ((await sql`SELECT 1 FROM users WHERE lower(username) = ${normalized} AND id != ${excludeId} LIMIT 1`) as unknown as unknown[])
    : ((await sql`SELECT 1 FROM users WHERE lower(username) = ${normalized} LIMIT 1`) as unknown as unknown[]);
  return rows.length > 0;
}

export async function countUsers(): Promise<number> {
  await ensureSchema();
  const rows = (await sql`SELECT count(*)::int AS count FROM users`) as unknown as { count: number }[];
  return rows[0]?.count ?? 0;
}
