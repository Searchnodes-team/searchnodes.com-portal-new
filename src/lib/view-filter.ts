import type { Order, Role } from "./types";

export interface StripOptions {
  /** Sales accounts only: whether THIS specific person is allowed to see cost price. */
  canViewCostPrice?: boolean;
}

/**
 * Role-based field stripping. This runs SERVER-SIDE before any order data is
 * handed to a client component, so a processor's browser never receives the
 * sell price or profit at all (not just a hidden column) — and a sales
 * account without cost-price permission never receives cost price either.
 */
export function stripOrderForRole(order: Order, role: Role, options: StripOptions = {}): Order {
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
      // The processor/outreacher deal with the vendor/site side only — the
      // client's identity isn't needed for that and stays with sales/admin.
      client: "",
      // Incentive figures and payout status are an Admin-dashboard concern.
      incentivePkr: 0,
      processorIncentivePaidFlag: "",
    };
  }
  if (role === "sales") {
    // Sales never sees profit (that's a margin figure, an admin-only
    // concern) or cost price, unless an admin has specifically turned cost
    // price on for this person.
    return {
      ...order,
      profit: 0,
      costPrice: options.canViewCostPrice ? order.costPrice : 0,
    };
  }
  // admin and accountant always see full pricing.
  return order;
}

/** Orders visible to this role / person, already field-stripped. */
export function getVisibleOrders(
  allOrders: Order[],
  role: Role,
  salesPersonName?: string,
  options: StripOptions = {}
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
  return visible.map((o) => stripOrderForRole(o, role, options));
}
