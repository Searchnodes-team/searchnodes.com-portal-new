"use server";

import { getOrders } from "./sheets";

/**
 * The client-safe view of an internal Orders-sheet row. Deliberately a
 * narrow projection of `Order` (see types.ts) — it excludes everything
 * vendor/margin/internal-ops related (costPrice, profit, vendorName,
 * vendorContact, processorNotes, salesNotes, incentive fields, adminCheck,
 * adminNote, salesPerson, invoiceFromVendor, paymentToVendor) so there is no
 * way for an internal detail to leak into the client portal, even if new
 * fields are later added to Order upstream.
 */
export interface ClientOrderView {
  orderId: string;
  website: string;
  linkType: string;
  targetUrl: string;
  anchorText: string;
  sellPrice: number;
  /** Collapsed, client-friendly wording — never the raw internal ProcessingStatus
   *  string, which can reference vendor-side details ("Waiting for advance
   *  payment") that would confuse or alarm a client about their own account. */
  status: "Queued" | "In Progress" | "Live" | "Not Placed";
  liveUrl: string | null;
  liveDate: string | null;
  invoiceSent: boolean;
  paymentStatus: string; // "Pending" | "Done" | "Advance requested" — already client-safe as-is
  clientPaidDate: string | null;
}

function toClientStatus(processingStatus: string): ClientOrderView["status"] {
  switch (processingStatus) {
    case "Live":
      return "Live";
    case "Not started":
      return "Queued";
    case "Request rejected":
      return "Not Placed";
    default:
      // "Writing article" / "In progress" / "Waiting for advance payment" /
      // "Waiting for new deal" / any other internal-ops label all read the
      // same to a client: it's being worked on.
      return "In Progress";
  }
}

/**
 * Real orders for one client, read from the internal Orders sheet (via the
 * same cached getOrders() the team portal uses — read-only, nothing here
 * writes back to the Sheet) and filtered to an EXACT match on the Client
 * column. sheetClientName must be the value an admin explicitly confirmed
 * for this client (see setClientRequestSheetNameAction) — this function
 * does no fuzzy/partial matching, so a typo just yields no rows rather than
 * someone else's.
 */
export async function getClientOrderViews(sheetClientName: string): Promise<ClientOrderView[]> {
  const name = sheetClientName.trim();
  if (!name) return [];
  const orders = await getOrders();
  return orders
    .filter((o) => o.client.trim() === name)
    .map((o) => ({
      orderId: o.orderId,
      website: o.website,
      linkType: o.linkType,
      targetUrl: o.targetUrl,
      anchorText: o.anchorText,
      sellPrice: o.sellPrice,
      status: toClientStatus(o.processingStatus),
      liveUrl: o.liveUrl || null,
      liveDate: o.liveDate,
      invoiceSent: o.invoiceToClient.trim().toLowerCase() === "sent",
      paymentStatus: o.paymentFromClient || "Pending",
      clientPaidDate: o.clientPaidDate,
    }))
    .sort((a, b) => (a.orderId < b.orderId ? 1 : -1));
}
