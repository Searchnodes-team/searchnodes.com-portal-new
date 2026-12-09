import { sql, ensureSchema } from "./db";
import type { Order } from "./types";

/**
 * Order overrides: the portal's own record of edits to an order (status,
 * vendor details, invoices, live link, etc.) that was originally sourced
 * from the CONTROL Google Sheet. The Sheet is read-only to this app
 * (service account has Viewer access only) and stays untouched — an
 * override simply takes priority over the Sheet's value for that field
 * whenever one has been saved.
 *
 * This is deliberately the ONLY write path for order data in the portal.
 * As more fields grow overrides over time, this table becomes the portal's
 * own source of truth and the Sheet import becomes a one-time/background
 * seed rather than the live system of record. It also layers on top of
 * orders created directly in the portal (see portal-orders.ts) the same
 * way it does on top of Sheet-sourced ones.
 */

/** Fields an override can carry, one key per order_overrides column (camelCase). */
export interface OrderOverrideFields {
  processingStatus?: string | null;
  invoiceToClient?: string | null;
  invoiceFromVendor?: string | null;
  vendorName?: string | null;
  vendorContact?: string | null;
  dealType?: string | null;
  costPrice?: number | null;
  paymentToVendor?: string | null;
  liveUrl?: string | null;
  liveDate?: string | null;
  writing?: string | null;
  processorNotes?: string | null;
  /** OK / REMOVED / CHANGED / PAGE DOWN — set by a processor's manual correction
   *  or by the automated link checker (see src/app/api/link-check). */
  linkStatus?: string | null;
  /** ISO date of the last time the link was checked, manually or automatically. */
  lastLinkCheck?: string | null;
  linkCheckNote?: string | null;
  // Sales-owned fields — lets a sales person correct their own order's
  // details after creation, and lets sales/accountant mark a client payment
  // received.
  client?: string | null;
  website?: string | null;
  linkType?: string | null;
  targetUrl?: string | null;
  anchorText?: string | null;
  clientArticleDetails?: string | null;
  salesNotes?: string | null;
  sellPrice?: number | null;
  /** Pending / Advance requested / Done. Setting this to "Done" auto-stamps
   *  clientPaidDate (see updatePaymentFromClientAction), same pattern as
   *  moving processingStatus to "Live" auto-stamps liveDate. */
  paymentFromClient?: string | null;
  clientPaidDate?: string | null;
  /** Soft-delete flag for a Sheet-sourced order — the Sheet is read-only, so
   *  this hides the order everywhere in the portal instead of removing a
   *  row. A portal-created order is hard-deleted instead (see portal-orders.ts). */
  deleted?: boolean | null;
}

export interface OrderOverride extends OrderOverrideFields {
  orderId: string;
  updatedBy: string | null;
  updatedAt: string;
}

interface OverrideRow {
  order_id: string;
  processing_status: string | null;
  invoice_to_client: string | null;
  invoice_from_vendor: string | null;
  vendor_name: string | null;
  vendor_contact: string | null;
  deal_type: string | null;
  cost_price: string | null; // NUMERIC comes back as a string from the driver
  payment_to_vendor: string | null;
  live_url: string | null;
  live_date: string | null;
  writing: string | null;
  processor_notes: string | null;
  link_status: string | null;
  last_link_check: string | null;
  link_check_note: string | null;
  client: string | null;
  website: string | null;
  link_type: string | null;
  target_url: string | null;
  anchor_text: string | null;
  client_article_details: string | null;
  sales_notes: string | null;
  sell_price: string | null;
  payment_from_client: string | null;
  client_paid_date: string | null;
  deleted: boolean | null;
  updated_by: string | null;
  updated_at: string;
}

function rowToOverride(r: OverrideRow): OrderOverride {
  return {
    orderId: r.order_id,
    processingStatus: r.processing_status,
    invoiceToClient: r.invoice_to_client,
    invoiceFromVendor: r.invoice_from_vendor,
    vendorName: r.vendor_name,
    vendorContact: r.vendor_contact,
    dealType: r.deal_type,
    costPrice: r.cost_price !== null && r.cost_price !== undefined ? Number(r.cost_price) : null,
    paymentToVendor: r.payment_to_vendor,
    liveUrl: r.live_url,
    liveDate: r.live_date,
    writing: r.writing,
    processorNotes: r.processor_notes,
    linkStatus: r.link_status,
    lastLinkCheck: r.last_link_check,
    linkCheckNote: r.link_check_note,
    client: r.client,
    website: r.website,
    linkType: r.link_type,
    targetUrl: r.target_url,
    anchorText: r.anchor_text,
    clientArticleDetails: r.client_article_details,
    salesNotes: r.sales_notes,
    sellPrice: r.sell_price !== null && r.sell_price !== undefined ? Number(r.sell_price) : null,
    paymentFromClient: r.payment_from_client,
    clientPaidDate: r.client_paid_date,
    deleted: r.deleted,
    updatedBy: r.updated_by,
    updatedAt: r.updated_at,
  };
}

/**
 * Loads every saved override, keyed by order ID. Fails soft (returns an
 * empty map) when there's no database configured, e.g. a local build
 * without DATABASE_URL pulled — the app should still render with plain
 * Sheet data in that case rather than crash.
 */
export async function getAllOverrides(): Promise<Record<string, OrderOverride>> {
  try {
    await ensureSchema();
    const rows = (await sql`SELECT * FROM order_overrides`) as unknown as OverrideRow[];
    const map: Record<string, OrderOverride> = {};
    for (const r of rows) map[r.order_id] = rowToOverride(r);
    return map;
  } catch {
    return {};
  }
}

/** Merges saved overrides on top of the Sheet-sourced (or portal-created) orders. */
export function applyOverrides(
  orders: Order[],
  overrides: Record<string, OrderOverride>
): Order[] {
  if (Object.keys(overrides).length === 0) return orders;
  return orders.map((o) => {
    const ov = overrides[o.orderId];
    if (!ov) return o;
    return {
      ...o,
      processingStatus: ov.processingStatus ?? o.processingStatus,
      invoiceToClient: ov.invoiceToClient ?? o.invoiceToClient,
      invoiceFromVendor: ov.invoiceFromVendor ?? o.invoiceFromVendor,
      vendorName: ov.vendorName ?? o.vendorName,
      vendorContact: ov.vendorContact ?? o.vendorContact,
      dealType: ov.dealType ?? o.dealType,
      costPrice: ov.costPrice ?? o.costPrice,
      paymentToVendor: ov.paymentToVendor ?? o.paymentToVendor,
      liveUrl: ov.liveUrl ?? o.liveUrl,
      liveDate: ov.liveDate ?? o.liveDate,
      writing: ov.writing ?? o.writing,
      processorNotes: ov.processorNotes ?? o.processorNotes,
      linkStatus: ov.linkStatus ?? o.linkStatus,
      lastLinkCheck: ov.lastLinkCheck ?? o.lastLinkCheck,
      linkCheckNote: ov.linkCheckNote ?? o.linkCheckNote,
      client: ov.client ?? o.client,
      website: ov.website ?? o.website,
      linkType: ov.linkType ?? o.linkType,
      targetUrl: ov.targetUrl ?? o.targetUrl,
      anchorText: ov.anchorText ?? o.anchorText,
      clientArticleDetails: ov.clientArticleDetails ?? o.clientArticleDetails,
      salesNotes: ov.salesNotes ?? o.salesNotes,
      sellPrice: ov.sellPrice ?? o.sellPrice,
      paymentFromClient: ov.paymentFromClient ?? o.paymentFromClient,
      clientPaidDate: ov.clientPaidDate ?? o.clientPaidDate,
    };
  });
}

export interface UpsertOverrideInput extends OrderOverrideFields {
  orderId: string;
  updatedBy: string;
}

const COLUMN_MAP: Record<keyof OrderOverrideFields, string> = {
  processingStatus: "processing_status",
  invoiceToClient: "invoice_to_client",
  invoiceFromVendor: "invoice_from_vendor",
  vendorName: "vendor_name",
  vendorContact: "vendor_contact",
  dealType: "deal_type",
  costPrice: "cost_price",
  paymentToVendor: "payment_to_vendor",
  liveUrl: "live_url",
  liveDate: "live_date",
  writing: "writing",
  processorNotes: "processor_notes",
  linkStatus: "link_status",
  lastLinkCheck: "last_link_check",
  linkCheckNote: "link_check_note",
  client: "client",
  website: "website",
  linkType: "link_type",
  targetUrl: "target_url",
  anchorText: "anchor_text",
  clientArticleDetails: "client_article_details",
  salesNotes: "sales_notes",
  sellPrice: "sell_price",
  paymentFromClient: "payment_from_client",
  clientPaidDate: "client_paid_date",
  deleted: "deleted",
};

/** Saves one or more fields for an order. Only the fields passed are changed. */
export async function upsertOrderOverride(input: UpsertOverrideInput): Promise<void> {
  await ensureSchema();
  const { orderId, updatedBy, ...fields } = input;

  const existingRows =
    (await sql`SELECT * FROM order_overrides WHERE order_id = ${orderId}`) as unknown as OverrideRow[];
  const current = existingRows[0] ? rowToOverride(existingRows[0]) : null;

  // Merge: a field that wasn't passed keeps whatever's already saved.
  const merged: Record<string, string | number | boolean | null> = {};
  for (const key of Object.keys(COLUMN_MAP) as (keyof OrderOverrideFields)[]) {
    const column = COLUMN_MAP[key];
    const passed = fields[key];
    merged[column] = passed !== undefined ? passed ?? null : current?.[key] ?? (key === "deleted" ? false : null);
  }

  await sql`
    INSERT INTO order_overrides (
      order_id, processing_status, invoice_to_client, invoice_from_vendor,
      vendor_name, vendor_contact, deal_type, cost_price, payment_to_vendor,
      live_url, live_date, writing, processor_notes,
      link_status, last_link_check, link_check_note,
      client, website, link_type, target_url, anchor_text,
      client_article_details, sales_notes, sell_price,
      payment_from_client, client_paid_date, deleted,
      updated_by, updated_at
    )
    VALUES (
      ${orderId}, ${merged.processing_status}, ${merged.invoice_to_client}, ${merged.invoice_from_vendor},
      ${merged.vendor_name}, ${merged.vendor_contact}, ${merged.deal_type}, ${merged.cost_price}, ${merged.payment_to_vendor},
      ${merged.live_url}, ${merged.live_date}, ${merged.writing}, ${merged.processor_notes},
      ${merged.link_status}, ${merged.last_link_check}, ${merged.link_check_note},
      ${merged.client}, ${merged.website}, ${merged.link_type}, ${merged.target_url}, ${merged.anchor_text},
      ${merged.client_article_details}, ${merged.sales_notes}, ${merged.sell_price},
      ${merged.payment_from_client}, ${merged.client_paid_date}, ${merged.deleted},
      ${updatedBy}, now()
    )
    ON CONFLICT (order_id) DO UPDATE SET
      processing_status = EXCLUDED.processing_status,
      invoice_to_client = EXCLUDED.invoice_to_client,
      invoice_from_vendor = EXCLUDED.invoice_from_vendor,
      vendor_name = EXCLUDED.vendor_name,
      vendor_contact = EXCLUDED.vendor_contact,
      deal_type = EXCLUDED.deal_type,
      cost_price = EXCLUDED.cost_price,
      payment_to_vendor = EXCLUDED.payment_to_vendor,
      live_url = EXCLUDED.live_url,
      live_date = EXCLUDED.live_date,
      writing = EXCLUDED.writing,
      processor_notes = EXCLUDED.processor_notes,
      link_status = EXCLUDED.link_status,
      last_link_check = EXCLUDED.last_link_check,
      link_check_note = EXCLUDED.link_check_note,
      client = EXCLUDED.client,
      website = EXCLUDED.website,
      link_type = EXCLUDED.link_type,
      target_url = EXCLUDED.target_url,
      anchor_text = EXCLUDED.anchor_text,
      client_article_details = EXCLUDED.client_article_details,
      sales_notes = EXCLUDED.sales_notes,
      sell_price = EXCLUDED.sell_price,
      payment_from_client = EXCLUDED.payment_from_client,
      client_paid_date = EXCLUDED.client_paid_date,
      deleted = EXCLUDED.deleted,
      updated_by = EXCLUDED.updated_by,
      updated_at = EXCLUDED.updated_at
  `;
}

/** Removes any saved override row for an order — used when a portal-created
 *  order is hard-deleted outright, so no orphan override row is left behind. */
export async function deleteOrderOverride(orderId: string): Promise<void> {
  await ensureSchema();
  await sql`DELETE FROM order_overrides WHERE order_id = ${orderId}`;
}
