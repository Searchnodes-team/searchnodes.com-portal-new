import type { Order, Role } from "./types";

/**
 * Role-based field stripping. This runs SERVER-SIDE before any order data is
 * handed to a client component, so a processor's browser never receives the
 * sell price or profit at all (not just a hidden column).
 */
export function stripOrderForRole(order: Order, role: Role): Order {
  if (role === "processor" || role === "outreacher") {
    return {
      ...order,
      sellPrice: 0,
      profit: 0,
      salesIncentivePercent: 0,
      salesIncentiveUsd: 0,
      salesIncentivePaidPkr: 0,
      // Client-side financial details are sales/admin concerns, not processor/outreacher.
      invoiceToClient: "",
      paymentFromClient: order.paymentFromClient, // status alone is fine (needed for Finished calc context)
    };
  }
  // admin, sales and accountant see full pricing (sales/accountant per spec, admin always)
  return order;
}

/** Orders visible to this role / person, already field-stripped. */
export function getVisibleOrders(
  allOrders: Order[],
  role: Role,
  salesPersonName?: string
): Order[] {
  let visible: Order[];
  if (role === "admin" || role === "accountant") {
    visible = allOrders;
  } else if (role === "sales") {
    visible = allOrders.filter((o) => o.salesPerson === salesPersonName);
  } else {
    // processor / outreacher: sees ALL processing orders, cost-only
    visible = allOrders;
  }
  return visible.map((o) => stripOrderForRole(o, role));
}
