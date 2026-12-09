"use server";

import { auth } from "@/auth";
import { getOrders } from "@/lib/sheets";
import { upsertOrderOverride, type OrderOverrideFields } from "@/lib/order-overrides";
import { revalidatePath } from "next/cache";
import type { Role } from "@/lib/types";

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
  extra?: Partial<Record<EditableOrderField, string | number | null>>;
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
};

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
    // A sales account can only touch the client invoice on their own orders.
    if (field === "invoiceToClient" && role === "sales") {
      const orders = await getOrders();
      const order = orders.find((o) => o.orderId === orderId);
      if (!order || order.salesPerson !== user.salesPersonName) {
        return { ok: false, error: "You can only edit invoices on your own orders." };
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
 * vendor payment status, live link, writing status, processor notes —
 * editable by admin or a processor, same as in the Sheet.
 */
export async function updateProcessorFieldAction(
  orderId: string,
  field: Exclude<EditableOrderField, "processingStatus" | "invoiceToClient" | "invoiceFromVendor">,
  value: string | number
): Promise<ActionResult> {
  return updateOrderFieldAction(orderId, field, value);
}
