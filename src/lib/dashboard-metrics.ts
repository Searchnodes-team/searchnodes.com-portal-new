import type { Order } from "./types";
import { getOrderPayMonth, getPayMonthForDate, incentiveFlagEquals, isOrderFinished } from "./business-rules";

export interface DashboardMetrics {
  totalOrders: number;
  byStatus: { status: string; count: number }[];
  revenue: number;
  cost: number;
  profit: number;
  marginPct: number;
  salesIncentive: { earned: number; payable: number; paid: number };
  processorIncentivePkr: { paid: number; waiting: number };
  currentPayMonth: {
    label: string;
    revenue: number;
    cost: number;
    profit: number;
    orderCount: number;
  };
}

export function computeDashboardMetrics(orders: Order[]): DashboardMetrics {
  const byStatusMap = new Map<string, number>();
  let revenue = 0;
  let cost = 0;
  let profit = 0;
  let salesEarned = 0;
  let salesPayable = 0;
  let salesPaid = 0;
  let processorPaidPkr = 0;
  let processorWaitingPkr = 0;

  const currentLabel = getPayMonthForDate(new Date()).label;

  let cmRevenue = 0;
  let cmCost = 0;
  let cmProfit = 0;
  let cmCount = 0;

  for (const o of orders) {
    byStatusMap.set(o.processingStatus, (byStatusMap.get(o.processingStatus) ?? 0) + 1);
    revenue += o.sellPrice;
    cost += o.costPrice;
    profit += o.profit;

    if (o.salesIncentiveStatus === "Earned") salesEarned += o.salesIncentiveUsd;
    if (o.salesIncentiveStatus === "Payable") salesPayable += o.salesIncentiveUsd;
    if (incentiveFlagEquals(o.salesIncentivePaidFlag, "Paid")) salesPaid += o.salesIncentiveUsd;

    if (incentiveFlagEquals(o.processorIncentivePaidFlag, "Paid")) {
      processorPaidPkr += o.incentivePkr;
    } else if (!incentiveFlagEquals(o.processorIncentivePaidFlag, "No incentive")) {
      processorWaitingPkr += o.incentivePkr;
    }

    const pm = getOrderPayMonth(o, "sales");
    if (pm && pm.label === currentLabel) {
      cmRevenue += o.sellPrice;
      cmCost += o.costPrice;
      cmProfit += o.profit;
      cmCount += 1;
    }
  }

  return {
    totalOrders: orders.length,
    byStatus: Array.from(byStatusMap.entries())
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    revenue,
    cost,
    profit,
    marginPct: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0,
    salesIncentive: { earned: salesEarned, payable: salesPayable, paid: salesPaid },
    processorIncentivePkr: { paid: processorPaidPkr, waiting: processorWaitingPkr },
    currentPayMonth: {
      label: currentLabel,
      revenue: cmRevenue,
      cost: cmCost,
      profit: cmProfit,
      orderCount: cmCount,
    },
  };
}

export function unfinishedCount(orders: Order[]): number {
  return orders.filter((o) => !isOrderFinished(o)).length;
}
