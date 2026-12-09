import type { Order, PayMonth } from "./types";

/**
 * Pay month rule (per spec):
 * - Cycle runs the 10th to the 10th.
 * - A date on the 11th or later counts in the NEXT month's cycle.
 * - The month LABEL is the month in which the cycle ENDS.
 *   e.g. a date of Nov 15 -> cycle "11 Nov to 10 Dec" -> label month = December.
 *        a date of Nov 3  -> cycle "11 Oct to 10 Nov" -> label month = November.
 */
export function getPayMonthForDate(date: Date): PayMonth {
  const day = date.getDate();
  let endMonth = date.getMonth(); // 0-indexed
  let endYear = date.getFullYear();

  if (day <= 10) {
    // belongs to the cycle ending THIS month (11th of prev month -> 10th of this month)
    // endMonth/endYear already correct
  } else {
    // 11th or later -> belongs to the cycle ending NEXT month
    endMonth += 1;
    if (endMonth > 11) {
      endMonth = 0;
      endYear += 1;
    }
  }

  const endDate = new Date(endYear, endMonth, 10);
  const startDate = new Date(endYear, endMonth - 1, 11); // handles year rollback automatically

  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const startMonthName = monthNames[startDate.getMonth()];
  const endMonthName = monthNames[endDate.getMonth()];
  const label = `11 ${startMonthName} to 10 ${endMonthName}`;

  return {
    label,
    endMonth: endMonth + 1, // 1-indexed for display
    endYear,
    startDate: startDate.toISOString().slice(0, 10),
    endDate: endDate.toISOString().slice(0, 10),
  };
}

/** Returns the pay-month label an order falls into, for sales (uses clientPaidDate) or
 *  processor (uses liveDate) payout purposes. Falls back to orderDate if neither is set. */
export function getOrderPayMonth(order: Order, basis: "sales" | "processor"): PayMonth | null {
  const dateStr =
    basis === "sales"
      ? order.clientPaidDate ?? order.liveDate ?? order.orderDate
      : order.liveDate ?? order.orderDate;
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return getPayMonthForDate(d);
}

/** The pay-month cycle that is in progress right now. */
export function getCurrentPayMonth(): PayMonth {
  return getPayMonthForDate(new Date());
}

/** The pay-month cycle immediately after the given one. */
export function advancePayMonth(pm: PayMonth): PayMonth {
  // pm.endMonth is 1-indexed for the CURRENT cycle's end month, which is exactly the
  // 0-indexed value of the NEXT month — so this date always lands in the next cycle.
  return getPayMonthForDate(new Date(pm.endYear, pm.endMonth, 10));
}

/** The pay-month cycle immediately before the given one. */
export function previousPayMonth(pm: PayMonth): PayMonth {
  return getPayMonthForDate(new Date(pm.endYear, pm.endMonth - 2, 10));
}

/**
 * The pay-month an order should be counted under RIGHT NOW.
 * - If the order already has a locking date (liveDate for processor payouts,
 *   clientPaidDate for sales payouts), its cycle is fixed to whenever that
 *   actually happened — finished business doesn't move.
 * - Otherwise the order is still open: start from its original order-date
 *   cycle and roll it forward past any cycle that has already closed, so an
 *   order that didn't go live (or didn't get paid) before its cycle ended
 *   automatically moves into the current open cycle instead of sitting
 *   stuck in a closed one.
 */
export function getEffectivePayMonth(order: Order, basis: "sales" | "processor"): PayMonth | null {
  const lockedDateStr = basis === "sales" ? order.clientPaidDate : order.liveDate;
  if (lockedDateStr) {
    const d = new Date(lockedDateStr);
    if (!isNaN(d.getTime())) return getPayMonthForDate(d);
  }

  const baseDateStr = order.orderDate;
  if (!baseDateStr) return null;
  const baseDate = new Date(baseDateStr);
  if (isNaN(baseDate.getTime())) return null;

  let pm = getPayMonthForDate(baseDate);
  const today = new Date();
  for (let guard = 0; guard < 240 && new Date(pm.endDate) < today; guard++) {
    pm = advancePayMonth(pm);
  }
  return pm;
}

/**
 * Pay-month dropdown options: every cycle that actually appears among the
 * given orders (using the auto-rolled-forward "effective" cycle, so stale
 * unfinished orders show up under the current month, not a dead one) plus a
 * trailing window of recent cycles, so a brand-new cycle appears the moment
 * it starts even before any order has landed in it yet. Never includes a
 * cycle that hasn't started. Sorted most-recent first.
 */
export function getPayMonthOptions(
  orders: Order[],
  basis: "sales" | "processor",
  trailingMonths = 6
): PayMonth[] {
  const current = getCurrentPayMonth();
  const currentKey = current.endYear * 12 + current.endMonth;

  const byKey = new Map<number, PayMonth>();
  const add = (pm: PayMonth | null) => {
    if (!pm) return;
    byKey.set(pm.endYear * 12 + pm.endMonth, pm);
  };

  orders.forEach((o) => add(getEffectivePayMonth(o, basis)));

  let pm = current;
  for (let i = 0; i < trailingMonths; i++) {
    add(pm);
    pm = previousPayMonth(pm);
  }

  return Array.from(byKey.entries())
    .filter(([key]) => key <= currentKey)
    .sort((a, b) => b[0] - a[0])
    .map(([, value]) => value);
}

/** FINISHED = Processing status Live AND Payment from client Done AND Payment to vendor Done. */
export function isOrderFinished(order: Order): boolean {
  return (
    order.processingStatus === "Live" &&
    order.paymentFromClient === "Done" &&
    order.paymentToVendor === "Done"
  );
}

/** Age in days since order date, used for the red "late" badge (> 5 days and not finished). */
export function getAgeDays(order: Order): number {
  if (typeof order.ageDays === "number" && !isNaN(order.ageDays)) return order.ageDays;
  const created = new Date(order.orderDate);
  if (isNaN(created.getTime())) return 0;
  const diffMs = Date.now() - created.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function isLate(order: Order): boolean {
  return !isOrderFinished(order) && getAgeDays(order) > 5;
}

export function isAdvanceRequested(order: Order): boolean {
  return (
    order.paymentToVendor === "Advance requested" ||
    order.paymentFromClient === "Advance requested"
  );
}

/**
 * Plain-language flags for "something about this order looks off" — not a
 * hard error, just worth a processor's attention. Returns an empty array
 * when nothing stands out.
 */
export function getOrderWarnings(order: Order): string[] {
  const warnings: string[] = [];
  const age = getAgeDays(order);

  if (order.processingStatus === "Live" && !order.liveUrl) {
    warnings.push("Marked Live but no live URL is filled in.");
  }
  if (order.processingStatus === "Live" && !order.liveDate) {
    warnings.push("Marked Live but no live date is set.");
  }
  if (isAdvanceRequested(order) && age > 10) {
    warnings.push("Advance payment has been pending for over 10 days.");
  }
  if (!isOrderFinished(order) && age > 14) {
    warnings.push(`Still open after ${age} days.`);
  }
  return warnings;
}

/** Case-insensitive compare, per spec ("Incentive paid flags... compared case-insensitively"). */
export function incentiveFlagEquals(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function formatDisplayDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  const day = d.getDate();
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${day} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatAge(order: Order): string {
  return `${getAgeDays(order)}d`;
}

/** Processor incentive per order, in PKR, per deal type. Only Ali/Inaam (processor role) earn it. */
export function getProcessorIncentivePkr(dealType: string): number {
  const normalized = dealType.trim().toLowerCase();
  if (normalized.includes("direct")) return 2000;
  if (normalized.includes("vendor")) return 1500;
  return 1000; // Linkvista / other platform
}
