import type { Order, Role } from "./types";

/**
 * Role-based field stripping. This runs SERVER-SIDE before any order data is
 * handed to a client component, so a processor's browser never receives the
 * sell price or profit at all (not just a hidden column).
 */
export function stripOrderForRole(order: Order, role: Role): Order {
  if (role === "processor") {
    return {
      ...order,
      sellPrice: 0,
      profit: 0,
      salesIncentivePercent: 0,
      salesIncentiveUsd: 0,
      salesIncentivePaidPkr: 0,
      // Client-side financial details are sales/admin concerns, not processor.
      invoiceToClient: "",
      paymentFromClient: order.paymentFromClient, // status alone is fine (needed for Finished calc context)
    };
  }
  // admin and sales see everything (sales sees sell + cost price per spec)
  return order;
}

/** Orders visible to this role / person, already field-stripped. */
export function getVisibleOrders(
  allOrders: Order[],
  role: Role,
  salesPersonName?: string
): Order[] {
  let visible: Order[];
  if (role === "admin") {
    visible = allOrders;
  } else if (role === "sales") {
    visible = allOrders.filter((o) => o.salesPerson === salesPersonName);
  } else {
    // processor: sees ALL processing orders, cost-only
    visible = allOrders;
  }
  return visible.map((o) => stripOrderForRole(o, role));
}
