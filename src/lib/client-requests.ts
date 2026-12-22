"use server";

import { randomBytes } from "crypto";
import { auth } from "@/auth";
import { sql, ensureSchema } from "@/lib/db";
import { revalidatePath } from "next/cache";

export type ClientRequestStatus = "New" | "Assigned" | "In talks" | "Won" | "Lost";

export interface ClientRequestItem {
  id: string;
  domain: string;
  niche: string;
  da: number;
  dr: number;
  price: number;
  targetUrl: string;
  anchorText: string;
}

export interface ClientRequest {
  id: string;
  token: string;
  fullName: string;
  email: string;
  company: string;
  country: string;
  notes: string;
  status: ClientRequestStatus;
  assignedTo: string | null;
  createdAt: string;
  items: ClientRequestItem[];
  /** The exact "Client" value in the internal Orders sheet, once an admin has
   *  confirmed it — see setClientRequestSheetNameAction. Null until set, in
   *  which case the portal shows no Orders/Live Links/Billing section at all
   *  rather than guessing. */
  sheetClientName: string | null;
}

export interface ClientMessage {
  id: string;
  senderRole: "client" | "sales" | "admin";
  senderName: string;
  body: string;
  createdAt: string;
}

interface RequestRow {
  id: string;
  token: string;
  full_name: string;
  email: string;
  company: string;
  country: string;
  notes: string;
  status: string;
  assigned_to: string | null;
  created_at: string;
  sheet_client_name: string | null;
}

interface ItemRow {
  id: string;
  request_id: string;
  domain: string;
  niche: string;
  da: number;
  dr: number;
  price: string;
  target_url: string;
  anchor_text: string;
}

interface MessageRow {
  id: string;
  sender_role: string;
  sender_name: string;
  body: string;
  created_at: string;
}

function rowToItem(r: ItemRow): ClientRequestItem {
  return {
    id: r.id,
    domain: r.domain,
    niche: r.niche,
    da: r.da,
    dr: r.dr,
    price: Number(r.price),
    targetUrl: r.target_url,
    anchorText: r.anchor_text,
  };
}

function rowToMessage(r: MessageRow): ClientMessage {
  return {
    id: r.id,
    senderRole: r.sender_role as ClientMessage["senderRole"],
    senderName: r.sender_name,
    body: r.body,
    createdAt: r.created_at,
  };
}

async function assembleRequest(row: RequestRow): Promise<ClientRequest> {
  const itemRows = (await sql`
    SELECT * FROM client_request_items WHERE request_id = ${row.id} ORDER BY created_at ASC
  `) as unknown as ItemRow[];
  return {
    id: row.id,
    token: row.token,
    fullName: row.full_name,
    email: row.email,
    company: row.company,
    country: row.country,
    notes: row.notes,
    status: row.status as ClientRequestStatus,
    assignedTo: row.assigned_to,
    createdAt: row.created_at,
    items: itemRows.map(rowToItem),
    sheetClientName: row.sheet_client_name,
  };
}

export interface RequestItemInput {
  domain: string;
  niche: string;
  da: number;
  dr: number;
  price: number;
  targetUrl: string;
  anchorText: string;
}

export interface CreateClientRequestInput {
  fullName: string;
  email: string;
  company: string;
  country: string;
  notes: string;
  items: RequestItemInput[];
}

/**
 * Creates a request from the public catalog (no login) and returns its
 * tracking token. The token is the client's only credential: the tracking +
 * chat page (/advertiser/request/[token]) is reachable by anyone who has
 * it, same trust model as an emailed receipt link.
 */
export async function createClientRequestAction(
  input: CreateClientRequestInput
): Promise<{ ok: boolean; error?: string; token?: string }> {
  try {
    await ensureSchema();
    if (!input.fullName.trim() || !input.email.trim()) {
      return { ok: false, error: "Name and email are required." };
    }
    if (input.items.length === 0) {
      return { ok: false, error: "Select at least one site before submitting." };
    }
    const token = randomBytes(16).toString("hex");
    const [row] = (await sql`
      INSERT INTO client_requests (token, full_name, email, company, country, notes)
      VALUES (${token}, ${input.fullName.trim()}, ${input.email.trim()}, ${input.company.trim()}, ${input.country.trim()}, ${input.notes.trim()})
      RETURNING id
    `) as unknown as { id: string }[];

    for (const item of input.items) {
      await sql`
        INSERT INTO client_request_items (request_id, domain, niche, da, dr, price, target_url, anchor_text)
        VALUES (${row.id}, ${item.domain}, ${item.niche}, ${item.da}, ${item.dr}, ${item.price}, ${item.targetUrl.trim()}, ${item.anchorText.trim()})
      `;
    }

    revalidatePath("/admin/requests");
    return { ok: true, token };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not submit your request." };
  }
}

/** Public — fetched by token, no auth. */
export async function getClientRequestByToken(
  token: string
): Promise<{ request: ClientRequest; messages: ClientMessage[] } | null> {
  try {
    await ensureSchema();
    const [row] = (await sql`
      SELECT * FROM client_requests WHERE token = ${token}
    `) as unknown as RequestRow[];
    if (!row) return null;
    const request = await assembleRequest(row);
    const messageRows = (await sql`
      SELECT * FROM client_messages WHERE request_id = ${row.id} ORDER BY created_at ASC
    `) as unknown as MessageRow[];
    return { request, messages: messageRows.map(rowToMessage) };
  } catch {
    return null;
  }
}

/**
 * Public — lets a client without their tracking link find their own
 * requests again by the email they submitted with (no login). Case- and
 * whitespace-insensitive match; newest first.
 */
export async function getClientRequestsByEmail(email: string): Promise<ClientRequest[]> {
  try {
    await ensureSchema();
    const normalized = email.trim().toLowerCase();
    if (!normalized) return [];
    const rows = (await sql`
      SELECT * FROM client_requests WHERE lower(email) = ${normalized} ORDER BY created_at DESC
    `) as unknown as RequestRow[];
    return Promise.all(rows.map(assembleRequest));
  } catch {
    return [];
  }
}

/** Public — the client posting in their own request's chat thread. */
export async function postClientMessageAction(
  token: string,
  body: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await ensureSchema();
    if (!body.trim()) return { ok: false, error: "Message can't be empty." };
    const [row] = (await sql`
      SELECT id, full_name FROM client_requests WHERE token = ${token}
    `) as unknown as { id: string; full_name: string }[];
    if (!row) return { ok: false, error: "Request not found." };
    await sql`
      INSERT INTO client_messages (request_id, sender_role, sender_name, body)
      VALUES (${row.id}, 'client', ${row.full_name}, ${body.trim()})
    `;
    revalidatePath(`/advertiser/request/${token}`);
    revalidatePath("/admin/requests");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not send your message." };
  }
}

async function requireAdminOrAssignedSales(requestId: string) {
  const session = await auth();
  if (!session?.user) throw new Error("You need to be signed in to do that.");
  const role = session.user.activeRole;
  if (role !== "admin" && role !== "sales") {
    throw new Error("You don't have permission to do that.");
  }
  if (role === "sales") {
    const [row] = (await sql`
      SELECT assigned_to FROM client_requests WHERE id = ${requestId}
    `) as unknown as { assigned_to: string | null }[];
    if (!row || row.assigned_to !== session.user.salesPersonName) {
      throw new Error("This request isn't assigned to you.");
    }
  }
  return session.user;
}

/** Admin-only: every incoming client request, newest first. */
export async function getAdminClientRequests(): Promise<ClientRequest[]> {
  await ensureSchema();
  const rows = (await sql`
    SELECT * FROM client_requests ORDER BY created_at DESC
  `) as unknown as RequestRow[];
  return Promise.all(rows.map(assembleRequest));
}

/** Admin-only: the same list, but scoped to a specific sales person's own assigned requests. */
export async function getSalesClientRequests(salesPersonName: string): Promise<ClientRequest[]> {
  await ensureSchema();
  const rows = (await sql`
    SELECT * FROM client_requests WHERE assigned_to = ${salesPersonName} ORDER BY created_at DESC
  `) as unknown as RequestRow[];
  return Promise.all(rows.map(assembleRequest));
}

export async function getClientRequestMessages(requestId: string): Promise<ClientMessage[]> {
  const rows = (await sql`
    SELECT * FROM client_messages WHERE request_id = ${requestId} ORDER BY created_at ASC
  `) as unknown as MessageRow[];
  return rows.map(rowToMessage);
}

/** Admin assigns (or reassigns) a request to a sales person / CRM owner. */
export async function assignClientRequestAction(
  requestId: string,
  salesPerson: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user || session.user.activeRole !== "admin") {
      return { ok: false, error: "Only an admin can assign requests." };
    }
    await sql`
      UPDATE client_requests
      SET assigned_to = ${salesPerson}, status = CASE WHEN status = 'New' THEN 'Assigned' ELSE status END, updated_at = now()
      WHERE id = ${requestId}
    `;
    revalidatePath("/admin/requests");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not assign this request." };
  }
}

/**
 * Admin-only: links this request to its exact "Client" value in the
 * internal Orders sheet, so the client portal can show real Live
 * Links/Billing data for it. Restricted to admin (not sales) since a wrong
 * value here would expose another client's invoices and live links — this
 * is a deliberate, confirmed match, never a guess. Pass an empty string to
 * unlink.
 */
export async function setClientRequestSheetNameAction(
  requestId: string,
  sheetClientName: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user || session.user.activeRole !== "admin") {
      return { ok: false, error: "Only an admin can link a request to the Orders sheet." };
    }
    const value = sheetClientName.trim();
    await sql`
      UPDATE client_requests SET sheet_client_name = ${value || null}, updated_at = now() WHERE id = ${requestId}
    `;
    revalidatePath("/admin/requests");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save this link." };
  }
}

export async function updateClientRequestStatusAction(
  requestId: string,
  status: ClientRequestStatus
): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireAdminOrAssignedSales(requestId);
    await sql`UPDATE client_requests SET status = ${status}, updated_at = now() WHERE id = ${requestId}`;
    revalidatePath("/admin/requests");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not update status." };
  }
}

/** Admin or the assigned sales person replying in a request's chat thread. */
export async function postTeamMessageAction(
  requestId: string,
  body: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await requireAdminOrAssignedSales(requestId);
    if (!body.trim()) return { ok: false, error: "Message can't be empty." };
    await sql`
      INSERT INTO client_messages (request_id, sender_role, sender_name, body)
      VALUES (${requestId}, ${user.activeRole === "admin" ? "admin" : "sales"}, ${user.name ?? "Team"}, ${body.trim()})
    `;
    revalidatePath("/admin/requests");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not send message." };
  }
}
