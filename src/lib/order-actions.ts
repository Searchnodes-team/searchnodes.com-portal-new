"use server";

import { auth } from "@/auth";
import { getOrders } from "@/lib/sheets";
import { upsertOrderOverride } from "@/lib/order-overrides";
import { revalidatePath } from "next/cache";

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
}

/** Admin or (while in the Processor view) a processor can change an order's status. */
export async function updateOrderStatusAction(
  orderId: string,
  status: string
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const canEdit = user.activeRole === "admin" || user.activeRole === "processor";
    if (!canEdit) {
      return { ok: false, error: "Only admin or processor can update order status." };
    }
    await upsertOrderOverride({
      orderId,
      processingStatus: status,
      updatedBy: user.name ?? "unknown",
    });
    revalidateOrderPages();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." };
  }
}

/**
 * Admin, accountant, or the owning sales person (while in the Sales view)
 * can fill in the invoice number sent to the client or received from the
 * vendor, for one specific order.
 */
export async function updateInvoiceAction(
  orderId: string,
  field: "invoiceToClient" | "invoiceFromVendor",
  value: string
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const role = user.activeRole;
    const canEdit = role === "admin" || role === "accountant" || role === "sales";
    if (!canEdit) {
      return { ok: false, error: "Only admin, accountant, or sales can edit invoices." };
    }
    if (role === "sales") {
      const orders = await getOrders();
      const order = orders.find((o) => o.orderId === orderId);
      if (!order || order.salesPerson !== user.salesPersonName) {
        return { ok: false, error: "You can only edit invoices on your own orders." };
      }
    }
    await upsertOrderOverride({
      orderId,
      invoiceToClient: field === "invoiceToClient" ? value : undefined,
      invoiceFromVendor: field === "invoiceFromVendor" ? value : undefined,
      updatedBy: user.name ?? "unknown",
    });
    revalidateOrderPages();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." };
  }
}
