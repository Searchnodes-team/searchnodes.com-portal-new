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
