import { sql, ensureSchema } from "./db";
import type { Order } from "./types";

/**
 * Orders created directly in the portal by a sales person, rather than
 * imported from the CONTROL Google Sheet (which stays read-only to this
 * app). Mirrors the Order shape 1:1 so these merge into getOrders() output
 * with no special-casing elsewhere, and order_overrides still layers edits
 * on top of these exactly the way it does for Sheet-sourced orders.
 */

interface PortalOrderRow {
  order_id: string;
  order_date: string;
  sales_person: string;
  client: string;
  website: string;
  link_type: string;
  target_url: string;
  anchor_text: string;
  client_article_details: string;
  sell_price: string;
  processor: string;
  processing_status: string;
  deal_type: string;
  vendor_name: string;
  vendor_contact: string;
  cost_price: string;
  live_url: string;
  live_date: string | null;
  processor_notes: string;
  sales_status: string;
  sales_notes: string;
  profit: string;
  month: string;
  incentive_pkr: string;
  age_days: number;
  last_updated: string;
  invoice_from_vendor: string;
  payment_to_vendor: string;
  payment_from_client: string;
  invoice_to_client: string;
  incentive_paid: string;
  admin_check: string;
  admin_note: string;
  link_status: string;
  last_link_check: string | null;
  link_check_note: string;
  writing: string;
  sales_incentive_percent: string;
  sales_incentive_usd: string;
  sales_incentive_status: string;
  sales_incentive_paid_pkr: string;
  pkr_rate_used: string;
  sales_payout_month: string;
  client_paid_date: string | null;
  sales_month: string;
  sales_incentive_paid_flag: string;
  processor_incentive_paid_flag: string;
}

function rowToOrder(r: PortalOrderRow): Order {
  return {
    orderId: r.order_id,
    orderDate: r.order_date,
    salesPerson: r.sales_person,
    client: r.client,
    website: r.website,
    linkType: r.link_type,
    targetUrl: r.target_url,
    anchorText: r.anchor_text,
    clientArticleDetails: r.client_article_details,
    sellPrice: Number(r.sell_price),
    processor: r.processor,
    processingStatus: r.processing_status,
    dealType: r.deal_type,
    vendorName: r.vendor_name,
    vendorContact: r.vendor_contact,
    costPrice: Number(r.cost_price),
    liveUrl: r.live_url,
    liveDate: r.live_date,
    processorNotes: r.processor_notes,
    salesStatus: r.sales_status,
    salesNotes: r.sales_notes,
    profit: Number(r.profit),
    month: r.month,
    incentivePkr: Number(r.incentive_pkr),
    ageDays: r.age_days,
    lastUpdated: r.last_updated,
    invoiceFromVendor: r.invoice_from_vendor,
    paymentToVendor: r.payment_to_vendor,
    paymentFromClient: r.payment_from_client,
    invoiceToClient: r.invoice_to_client,
    incentivePaid: r.incentive_paid,
    adminCheck: r.admin_check,
    adminNote: r.admin_note,
    linkStatus: r.link_status,
    lastLinkCheck: r.last_link_check,
    linkCheckNote: r.link_check_note,
    writing: r.writing,
    salesIncentivePercent: Number(r.sales_incentive_percent),
    salesIncentiveUsd: Number(r.sales_incentive_usd),
    salesIncentiveStatus: r.sales_incentive_status,
    salesIncentivePaidPkr: Number(r.sales_incentive_paid_pkr),
    pkrRateUsed: Number(r.pkr_rate_used),
    salesPayoutMonth: r.sales_payout_month,
    clientPaidDate: r.client_paid_date,
    salesMonth: r.sales_month,
    salesIncentivePaidFlag: r.sales_incentive_paid_flag,
    processorIncentivePaidFlag: r.processor_incentive_paid_flag,
  };
}

/**
 * Every order created directly in the portal. Fails soft to an empty list
 * when there's no database configured, same as getAllOverrides, so the app
 * still renders with plain Sheet/mock data rather than crashing.
 */
export async function getPortalOrders(): Promise<Order[]> {
  try {
    await ensureSchema();
    const rows =
      (await sql`SELECT * FROM portal_orders ORDER BY created_at DESC`) as unknown as PortalOrderRow[];
    return rows.map(rowToOrder);
  } catch {
    return [];
  }
}

/**
 * Next sequential order ID (e.g. "SN-00001" -> "SN-00002"), based on every
 * order currently known — Sheet-sourced and portal-created alike — so a
 * brand-new order never collides with an ID already used in the Sheet.
 */
export function nextOrderId(existingOrders: Order[]): string {
  let max = 0;
  for (const o of existingOrders) {
    const m = /^SN-(\d+)$/.exec(o.orderId.trim());
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `SN-${String(max + 1).padStart(5, "0")}`;
}

export interface CreatePortalOrderInput {
  orderId: string;
  salesPerson: string;
  client: string;
  website: string;
  linkType: string;
  targetUrl: string;
  anchorText: string;
  clientArticleDetails: string;
  salesNotes: string;
  sellPrice: number;
  createdBy: string;
}

/** Everything else (processor, status, vendor, payments…) is left at the
 *  table's own defaults and filled in later as the order moves through
 *  Processing — same as a brand-new row would start out in the Sheet. */
/** Hard-deletes a portal-created order. Returns false (no-op) if the order
 *  ID wasn't a portal order to begin with — e.g. it came from the Sheet,
 *  which has to be soft-deleted instead (see order-overrides.ts). */
export async function deletePortalOrder(orderId: string): Promise<boolean> {
  await ensureSchema();
  const rows = (await sql`DELETE FROM portal_orders WHERE order_id = ${orderId} RETURNING order_id`) as unknown[];
  return rows.length > 0;
}

export async function createPortalOrder(input: CreatePortalOrderInput): Promise<void> {
  await ensureSchema();
  const today = new Date().toISOString().slice(0, 10);
  await sql`
    INSERT INTO portal_orders (
      order_id, order_date, sales_person, client, website, link_type,
      target_url, anchor_text, client_article_details, sell_price,
      sales_notes, last_updated, created_by
    ) VALUES (
      ${input.orderId}, ${today}, ${input.salesPerson}, ${input.client}, ${input.website}, ${input.linkType},
      ${input.targetUrl}, ${input.anchorText}, ${input.clientArticleDetails}, ${input.sellPrice},
      ${input.salesNotes}, ${today}, ${input.createdBy}
    )
  `;
}
