"use server";

import { auth } from "@/auth";
import { getOrders } from "@/lib/sheets";
import { upsertOrderOverride, deleteOrderOverride, type OrderOverrideFields } from "@/lib/order-overrides";
import { createPortalOrder, deletePortalOrder, nextOrderId } from "@/lib/portal-orders";
import { revalidatePath } from "next/cache";
import type { Order, Role } from "@/lib/types";
import { MAX_BULK_ROWS } from "@/lib/bulk-orders";

/** Every page that renders an order table/drawer, so edits show up right away. */
function revalidateOrderPages() {
  revalidatePath("/orders");
  revalidatePath("/sales");
  revalidatePath("/processor");
  revalidatePath("/accountant");
  revalidatePath("/dashboard");
}

async function requireSessionUser() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("You need to be signed in to do that.");
  }
  return session.user;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  /** Any extra fields the server changed as a side effect (e.g. auto-filled live date), so the UI can reflect them without a full reload. */
  extra?: Partial<Record<EditableOrderField, string | number | boolean | null>>;
}

export type EditableOrderField = keyof OrderOverrideFields;

/**
 * Which active role(s), besides admin (who can edit everything), can edit
 * each field. Mirrors who owns each column in the old Processing/Control
 * sheets: the processor enters vendor details, cost price, vendor
 * invoice/payment and the live link; sales enters the client invoice;
 * accountant reconciles both sides.
 */
const FIELD_ROLES: Partial<Record<EditableOrderField, Role[]>> = {
  processingStatus: ["processor"],
  invoiceToClient: ["sales", "accountant"],
  invoiceFromVendor: ["processor", "accountant"],
  vendorName: ["processor"],
  vendorContact: ["processor"],
  dealType: ["processor"],
  costPrice: ["processor"],
  paymentToVendor: ["processor"],
  liveUrl: ["processor"],
  liveDate: ["processor"],
  writing: ["processor"],
  processorNotes: ["processor"],
  linkStatus: ["processor"],
  lastLinkCheck: ["processor"],
  linkCheckNote: ["processor"],
  // Sales-owned fields: a sales person can correct their own order's details
  // after creation; sales/accountant can mark a client payment received.
  client: ["sales"],
  website: ["sales"],
  linkType: ["sales"],
  targetUrl: ["sales"],
  anchorText: ["sales"],
  clientArticleDetails: ["sales"],
  salesNotes: ["sales"],
  sellPrice: ["sales"],
  paymentFromClient: ["sales", "accountant"],
  clientPaidDate: ["sales", "accountant"],
};

/** Fields a sales account may only touch on orders assigned to them — every
 *  field a sales person authors or a payment-status field they reconcile. */
const SALES_OWNED_FIELDS: EditableOrderField[] = [
  "client",
  "website",
  "linkType",
  "targetUrl",
  "anchorText",
  "clientArticleDetails",
  "salesNotes",
  "sellPrice",
  "invoiceToClient",
  "paymentFromClient",
  "clientPaidDate",
];

function canEditField(role: Role, field: EditableOrderField): boolean {
  if (role === "admin") return true;
  return FIELD_ROLES[field]?.includes(role) ?? false;
}

async function updateOrderFieldAction(
  orderId: string,
  field: EditableOrderField,
  value: string | number | null,
  extraPatch?: OrderOverrideFields
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const role = user.activeRole;
    if (!canEditField(role, field)) {
      return { ok: false, error: "You don't have permission to edit that field." };
    }
    // A sales account can only touch their own fields on their own orders.
    if (role === "sales" && SALES_OWNED_FIELDS.includes(field)) {
      const orders = await getOrders();
      const order = orders.find((o) => o.orderId === orderId);
      if (!order || order.salesPerson !== user.salesPersonName) {
        return { ok: false, error: "You can only edit orders assigned to you." };
      }
    }
    const patch = { [field]: value, ...extraPatch } as OrderOverrideFields;
    await upsertOrderOverride({
      orderId,
      ...patch,
      updatedBy: user.name ?? "unknown",
    });
    revalidateOrderPages();
    return { ok: true, extra: extraPatch ?? undefined };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." };
  }
}

/**
 * Admin, or (while in the Processor view) a processor, can change an
 * order's status. Moving a status to "Live" automatically fills in today's
 * date as the live date (if one isn't already set) — same sequence the
 * team follows by hand today — so Sales sees it land without the
 * processor having to fill in a separate field.
 */
export async function updateOrderStatusAction(orderId: string, status: string): Promise<ActionResult> {
  let extraPatch: OrderOverrideFields | undefined;
  if (status === "Live") {
    const orders = await getOrders();
    const order = orders.find((o) => o.orderId === orderId);
    if (order && !order.liveDate) {
      extraPatch = { liveDate: new Date().toISOString().slice(0, 10) };
    }
  }
  return updateOrderFieldAction(orderId, "processingStatus", status, extraPatch);
}

/**
 * Manually correcting a link's status (e.g. the automated checker flagged it
 * REMOVED by mistake — a script hiccup, a redirect it didn't follow, a page
 * that was briefly down — and a human confirms the link is actually still
 * live) always stamps today as the last-checked date, the same way any other
 * check (automated or manual) would.
 */
export async function updateLinkStatusAction(orderId: string, status: string): Promise<ActionResult> {
  return updateOrderFieldAction(orderId, "linkStatus", status, {
    lastLinkCheck: new Date().toISOString().slice(0, 10),
  });
}

/**
 * Admin, accountant, or the owning sales person (while in the Sales view)
 * can fill in the invoice sent to the client; admin, accountant, or a
 * processor can fill in the invoice received from the vendor.
 */
export async function updateInvoiceAction(
  orderId: string,
  field: "invoiceToClient" | "invoiceFromVendor",
  value: string
): Promise<ActionResult> {
  return updateOrderFieldAction(orderId, field, value);
}

/**
 * The rest of the Processing sheet's columns — vendor details, cost price,
 * vendor payment status, live link, writing status, processor notes — plus
 * the sales-owned order-detail fields, editable by admin or the owning role,
 * same as in the Sheet.
 */
export async function updateProcessorFieldAction(
  orderId: string,
  field: Exclude<
    EditableOrderField,
    "processingStatus" | "invoiceToClient" | "invoiceFromVendor" | "paymentFromClient"
  >,
  value: string | number
): Promise<ActionResult> {
  return updateOrderFieldAction(orderId, field, value);
}

/**
 * Marking a client payment "Done" auto-stamps today's date as the client
 * paid date (if one isn't already set) — same sequence as moving processing
 * status to "Live" auto-filling the live date — so the pay-month cycle and
 * the "payment received" totals line up without an extra manual step.
 */
export async function updatePaymentFromClientAction(
  orderId: string,
  status: string
): Promise<ActionResult> {
  let extraPatch: OrderOverrideFields | undefined;
  if (status === "Done") {
    const orders = await getOrders();
    const order = orders.find((o) => o.orderId === orderId);
    if (order && !order.clientPaidDate) {
      extraPatch = { clientPaidDate: new Date().toISOString().slice(0, 10) };
    }
  }
  return updateOrderFieldAction(orderId, "paymentFromClient", status, extraPatch);
}

export interface CreateOrderInput {
  client: string;
  website: string;
  linkType: string;
  targetUrl: string;
  anchorText: string;
  /** Guest post: a Google Doc link to the drafted article. Niche edit /
   *  link insertion: the already-published page the link will be placed on. */
  clientArticleDetails: string;
  /** Freeform box for pasting the whole raw order / link-insertion request. */
  salesNotes: string;
  sellPrice: number;
  /** Only used when an admin is creating on behalf of a sales person. */
  salesPerson?: string;
}

/**
 * Sales (or admin, on behalf of a sales person) creates a new order directly
 * in the portal — order ID is generated automatically, never entered by
 * hand. Lands in the portal_orders table (see portal-orders.ts) and merges
 * into getOrders() output right alongside Sheet rows from then on.
 */
export async function createOrderAction(
  input: CreateOrderInput
): Promise<ActionResult & { orderId?: string }> {
  try {
    const user = await requireSessionUser();
    const role = user.activeRole;
    if (role !== "sales" && role !== "admin") {
      return { ok: false, error: "You don't have permission to create orders." };
    }
    const salesPerson = role === "admin" ? input.salesPerson : user.salesPersonName;
    if (!salesPerson) {
      return { ok: false, error: "No sales person is set for this order." };
    }
    if (!input.client.trim() || !input.website.trim()) {
      return { ok: false, error: "Client and website are required." };
    }
    if (!Number.isFinite(input.sellPrice) || input.sellPrice <= 0) {
      return { ok: false, error: "Enter a valid sell price." };
    }

    const existingOrders = await getOrders();
    const orderId = nextOrderId(existingOrders);

    await createPortalOrder({
      orderId,
      salesPerson,
      client: input.client.trim(),
      website: input.website.trim(),
      linkType: input.linkType,
      targetUrl: input.targetUrl.trim(),
      anchorText: input.anchorText.trim(),
      clientArticleDetails: input.clientArticleDetails.trim(),
      salesNotes: input.salesNotes.trim(),
      sellPrice: input.sellPrice,
      createdBy: user.name ?? "unknown",
    });

    revalidateOrderPages();
    return { ok: true, orderId };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not create the order." };
  }
}

export interface BulkCreateRowInput {
  client: string;
  website: string;
  linkType: string;
  targetUrl: string;
  anchorText: string;
  clientArticleDetails: string;
  salesNotes: string;
  sellPrice: number;
  /** Only used when an admin is uploading on behalf of a sales person. */
  salesPerson?: string;
}

export interface BulkRowResult {
  rowNumber: number;
  ok: boolean;
  orderId?: string;
  error?: string;
}

/**
 * Creates many orders at once from an uploaded sheet. Mirrors
 * createOrderAction's validation per row rather than trusting anything the
 * browser already checked, and generates order IDs sequentially within the
 * same batch (each new ID is fed back in before the next one is minted, so
 * two rows in one upload never collide).
 */
export async function bulkCreateOrdersAction(
  rows: BulkCreateRowInput[]
): Promise<{ ok: boolean; error?: string; results?: BulkRowResult[] }> {
  try {
    const user = await requireSessionUser();
    const role = user.activeRole;
    if (role !== "sales" && role !== "admin") {
      return { ok: false, error: "You don't have permission to create orders." };
    }
    if (!rows.length) {
      return { ok: false, error: "No rows to upload." };
    }
    if (rows.length > MAX_BULK_ROWS) {
      return { ok: false, error: `Upload at most ${MAX_BULK_ROWS} orders at a time.` };
    }

    let existingOrders = await getOrders();
    const results: BulkRowResult[] = [];

    for (let i = 0; i < rows.length; i++) {
      const input = rows[i];
      const rowNumber = i + 1;
      const salesPerson = role === "admin" ? input.salesPerson?.trim() : user.salesPersonName;
      if (!salesPerson) {
        results.push({ rowNumber, ok: false, error: "No sales person set for this row." });
        continue;
      }
      if (!input.client.trim() || !input.website.trim()) {
        results.push({ rowNumber, ok: false, error: "Client and website are required." });
        continue;
      }
      if (!Number.isFinite(input.sellPrice) || input.sellPrice <= 0) {
        results.push({ rowNumber, ok: false, error: "Invalid sell price." });
        continue;
      }

      const orderId = nextOrderId(existingOrders);
      await createPortalOrder({
        orderId,
        salesPerson,
        client: input.client.trim(),
        website: input.website.trim(),
        linkType: input.linkType || "Guest post",
        targetUrl: input.targetUrl?.trim() ?? "",
        anchorText: input.anchorText?.trim() ?? "",
        clientArticleDetails: input.clientArticleDetails?.trim() ?? "",
        salesNotes: input.salesNotes?.trim() ?? "",
        sellPrice: input.sellPrice,
        createdBy: user.name ?? "unknown",
      });
      // Feed the freshly-minted ID back in so the next row's nextOrderId
      // call doesn't hand out the same number again.
      existingOrders = [...existingOrders, { orderId } as Order];
      results.push({ rowNumber, ok: true, orderId });
    }

    revalidateOrderPages();
    const okCount = results.filter((r) => r.ok).length;
    return {
      ok: okCount > 0,
      results,
      error: okCount === 0 ? "No rows could be created — see the errors below." : undefined,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not process the upload." };
  }
}

/**
 * Deletes an order outright. Admin can delete any order; a sales person can
 * only delete an order assigned to them. A portal-created order is removed
 * for good; a Sheet-sourced order can't actually be removed (the Sheet is
 * read-only), so it's hidden everywhere in the portal instead via a
 * soft-delete flag.
 */
export async function deleteOrderAction(orderId: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const role = user.activeRole;
    if (role !== "admin" && role !== "sales") {
      return { ok: false, error: "You don't have permission to delete orders." };
    }
    const orders = await getOrders();
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) {
      return { ok: false, error: "Order not found." };
    }
    if (role === "sales" && order.salesPerson !== user.salesPersonName) {
      return { ok: false, error: "You can only delete orders assigned to you." };
    }

    const removedFromPortal = await deletePortalOrder(orderId);
    if (removedFromPortal) {
      await deleteOrderOverride(orderId);
    } else {
      await upsertOrderOverride({ orderId, deleted: true, updatedBy: user.name ?? "unknown" });
    }

    revalidateOrderPages();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not delete the order." };
  }
}
