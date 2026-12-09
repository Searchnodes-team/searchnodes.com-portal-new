import { google } from "googleapis";
import type { Order, LostLink } from "./types";
import { generateMockOrders, generateMockLostLinks } from "./mock-data";
import { getAllOverrides, applyOverrides } from "./order-overrides";
import { getPortalOrders } from "./portal-orders";

/**
 * Data-access layer for the CONTROL and Processing spreadsheets.
 *
 * IMPORTANT: reads map columns BY HEADER NAME, never by position, because the
 * source sheets have hidden columns and positions may change (per spec).
 *
 * Until real credentials are supplied (SHEETS_SERVICE_ACCOUNT_EMAIL,
 * SHEETS_SERVICE_ACCOUNT_KEY, CONTROL_SPREADSHEET_ID), this falls back to
 * mock data so the UI can be built and reviewed end-to-end.
 */

const CACHE_TTL_MS = 90_000; // 90s, well under Sheets API quota for this team size

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

let ordersCache: CacheEntry<Order[]> | null = null;
let lostLinksCache: CacheEntry<LostLink[]> | null = null;

/**
 * While the portal is being rebuilt/tested, set USE_SAMPLE_DATA=true in
 * Vercel's env vars to force generated sample orders everywhere, even
 * though the real Sheet credentials are configured — so the team can try
 * out new screens and workflows without touching real client data. Unset
 * it (or set to anything else) once ready to switch back to live data.
 */
function forcedSampleData(): boolean {
  return process.env.USE_SAMPLE_DATA === "true";
}

function hasRealCredentials(): boolean {
  if (forcedSampleData()) return false;
  return Boolean(
    process.env.SHEETS_SERVICE_ACCOUNT_EMAIL &&
      process.env.SHEETS_SERVICE_ACCOUNT_KEY &&
      process.env.CONTROL_SPREADSHEET_ID
  );
}

function getSheetsClient() {
  const auth = new google.auth.JWT({
    email: process.env.SHEETS_SERVICE_ACCOUNT_EMAIL,
    // Vercel env vars can't hold real newlines; keys are stored with \n escaped.
    key: process.env.SHEETS_SERVICE_ACCOUNT_KEY?.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  return google.sheets({ version: "v4", auth });
}

/** Maps a header row + data row into a record keyed by header text. */
function rowsToRecords(rows: string[][]): Record<string, string>[] {
  if (rows.length === 0) return [];
  const headers = rows[0];
  return rows.slice(1).map((row) => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header.trim()] = row[idx] ?? "";
    });
    return record;
  });
}

function toNumber(v: string | undefined): number {
  if (!v) return 0;
  const n = parseFloat(v.replace(/[^0-9.-]/g, ""));
  return isNaN(n) ? 0 : n;
}

function toDateOrNull(v: string | undefined): string | null {
  if (!v || !v.trim()) return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/** Maps one CONTROL "Orders" row (keyed by header name) to our Order type. */
function recordToOrder(r: Record<string, string>): Order {
  return {
    orderId: r["Order ID"] ?? "",
    orderDate: toDateOrNull(r["Order date"]) ?? "",
    salesPerson: r["Sales person"] ?? "",
    client: r["Client"] ?? "",
    website: r["Website"] ?? "",
    linkType: r["Link type"] ?? "",
    targetUrl: r["Target URL"] ?? "",
    anchorText: r["Anchor text"] ?? "",
    clientArticleDetails: r["Client article / details"] ?? "",
    sellPrice: toNumber(r["Sell price"]),
    processor: r["Processor"] ?? "",
    processingStatus: r["Processing status"] ?? "",
    dealType: r["Deal type"] ?? "",
    vendorName: r["Vendor name"] ?? "",
    vendorContact: r["Vendor contact"] ?? "",
    costPrice: toNumber(r["Cost price"]),
    liveUrl: r["Live URL"] ?? "",
    liveDate: toDateOrNull(r["Live date"]),
    processorNotes: r["Processor notes"] ?? "",
    salesStatus: r["Sales status"] ?? "",
    salesNotes: r["Sales notes"] ?? "",
    profit: toNumber(r["Profit"]),
    month: r["Month"] ?? "",
    incentivePkr: toNumber(r["Incentive PKR"]),
    ageDays: toNumber(r["Age (days)"]),
    lastUpdated: toDateOrNull(r["Last updated"]) ?? "",
    invoiceFromVendor: r["Invoice from vendor"] ?? "",
    paymentToVendor: r["Payment to vendor"] ?? "",
    paymentFromClient: r["Payment from client"] ?? "",
    invoiceToClient: r["Invoice to client"] ?? "",
    incentivePaid: r["Incentive paid"] ?? "",
    adminCheck: r["Admin check"] ?? "",
    adminNote: r["Admin note"] ?? "",
    linkStatus: r["Link status"] ?? "",
    lastLinkCheck: toDateOrNull(r["Last link check"]),
    linkCheckNote: r["Link check note"] ?? "",
    writing: r["Writing"] ?? "",
    salesIncentivePercent: toNumber(r["Sales incentive %"]),
    salesIncentiveUsd: toNumber(r["Sales incentive (USD)"]),
    salesIncentiveStatus: r["Sales incentive status"] ?? "",
    salesIncentivePaidPkr: toNumber(r["Sales incentive paid (PKR)"]),
    pkrRateUsed: toNumber(r["PKR rate used"]),
    salesPayoutMonth: r["Sales payout month"] ?? "",
    clientPaidDate: toDateOrNull(r["Client paid date"]),
    salesMonth: r["Sales month"] ?? "",
    salesIncentivePaidFlag: r["Sales incentive paid?"] ?? "",
    processorIncentivePaidFlag: r["Processor incentive paid?"] ?? "",
  };
}

async function fetchOrdersFromSheet(): Promise<Order[]> {
  const sheets = getSheetsClient();
  const spreadsheetId = process.env.CONTROL_SPREADSHEET_ID!;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: "Orders",
  });
  const rows = (res.data.values as string[][]) ?? [];
  return rowsToRecords(rows).map(recordToOrder);
}

async function fetchLostLinksFromSheet(): Promise<LostLink[]> {
  const sheets = getSheetsClient();
  const spreadsheetId = process.env.PROCESSING_SPREADSHEET_ID!;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: "Lost links",
  });
  const rows = (res.data.values as string[][]) ?? [];
  return rowsToRecords(rows).map((r) => ({
    orderId: r["Order ID"] ?? "",
    website: r["Website"] ?? "",
    liveUrl: r["Live URL"] ?? "",
    client: r["Client"] ?? "",
    salesPerson: r["Sales person"] ?? "",
    statusFound: (r["Status found"] as LostLink["statusFound"]) ?? "REMOVED",
    dateFlagged: r["Date flagged"] ?? "",
    verdict: (r["Verdict"] as LostLink["verdict"]) ?? "Not checked",
    note: r["Note"] ?? "",
  }));
}

/**
 * Orders as the rest of the app should see them: the Sheet's data (cached,
 * read-only) plus any orders created directly in the portal, with any saved
 * portal overrides — status/invoice edits made inside the portal — applied
 * on top of both. Overrides and portal-created orders are re-read on every
 * call (not cached) so an edit or a brand-new order shows up immediately,
 * not after the Sheet cache's 90s TTL.
 */
export async function getOrders(): Promise<Order[]> {
  let base: Order[];
  if (ordersCache && Date.now() - ordersCache.fetchedAt < CACHE_TTL_MS) {
    base = ordersCache.data;
  } else {
    base = hasRealCredentials() ? await fetchOrdersFromSheet() : generateMockOrders();
    ordersCache = { data: base, fetchedAt: Date.now() };
  }
  const [overrides, portalOrders] = await Promise.all([getAllOverrides(), getPortalOrders()]);
  const merged = applyOverrides([...portalOrders, ...base], overrides);
  // A Sheet-sourced order the team deleted is soft-deleted via an override
  // flag (the Sheet itself can't be written to); a portal-created order is
  // hard-deleted outright, so it's simply already gone from `portalOrders`.
  return merged.filter((o) => !overrides[o.orderId]?.deleted);
}

export async function getLostLinks(): Promise<LostLink[]> {
  if (lostLinksCache && Date.now() - lostLinksCache.fetchedAt < CACHE_TTL_MS) {
    return lostLinksCache.data;
  }
  const data = hasRealCredentials() ? await fetchLostLinksFromSheet() : generateMockLostLinks();
  lostLinksCache = { data, fetchedAt: Date.now() };
  return data;
}

export function isUsingMockData(): boolean {
  return !hasRealCredentials();
}
