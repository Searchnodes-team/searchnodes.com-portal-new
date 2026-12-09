"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Order } from "@/lib/types";
import {
  getCurrentPayMonth,
  getEffectivePayMonth,
  getPayMonthOptions,
  incentiveFlagEquals,
} from "@/lib/business-rules";
import { StatsStrip, StatItem } from "@/components/stats-strip";
import AddOrderPanel from "@/components/add-order-panel";
import OrderTable from "@/components/order-table";

interface SalesViewProps {
  orders: Order[];
  salesPeople: string[];
  /** If set, the sales-person picker is locked to this name (logged-in sales person). */
  lockedSalesPerson?: string;
  /** Whether to show the Cost column — admin always; a given sales person only if granted. */
  showCostPrice: boolean;
}

export default function SalesView({
  orders,
  salesPeople,
  lockedSalesPerson,
  showCostPrice,
}: SalesViewProps) {
  const router = useRouter();
  const currentMonthLabel = useMemo(() => getCurrentPayMonth().label, []);

  const [salesPerson, setSalesPerson] = useState(lockedSalesPerson ?? salesPeople[0] ?? "All");
  const [incentiveFilter, setIncentiveFilter] = useState<"All" | "Not paid" | "Paid">("All");
  // Defaults to the running pay-month cycle rather than "All", per the sales
  // team's own request — the numbers up top should read as "this month"
  // unless someone deliberately looks back.
  const [payMonth, setPayMonth] = useState<string>(currentMonthLabel);
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [justCreated, setJustCreated] = useState<string | null>(null);

  const personOrders = useMemo(
    () => orders.filter((o) => salesPerson === "All" || o.salesPerson === salesPerson),
    [orders, salesPerson]
  );

  // Same auto-rolling pay-month logic as the Processor dashboard: always
  // includes the cycle in progress right now (even with zero orders in it
  // yet), and an order that didn't get paid before its cycle closed rolls
  // forward into the current open one automatically.
  const payMonthOptions = useMemo(
    () => getPayMonthOptions(personOrders, "sales"),
    [personOrders]
  );

  const filtered = useMemo(() => {
    return personOrders.filter((o) => {
      if (payMonth !== "All") {
        const pm = getEffectivePayMonth(o, "sales");
        if (!pm || pm.label !== payMonth) return false;
      }
      if (incentiveFilter !== "All") {
        if (!incentiveFlagEquals(o.salesIncentivePaidFlag, incentiveFilter)) return false;
      }
      return true;
    });
  }, [personOrders, payMonth, incentiveFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, o) => {
        acc.sell += o.sellPrice;
        const paid = o.paymentFromClient === "Done";
        if (paid) acc.received += o.sellPrice;
        else acc.pending += o.sellPrice;
        // Incentive only counts once the client has actually paid — it's
        // earned on the sale, but not "real" until the money is in.
        if (paid) acc.incentiveUsd += o.salesIncentiveUsd;
        return acc;
      },
      { sell: 0, pending: 0, received: 0, incentiveUsd: 0 }
    );
  }, [filtered]);

  function handleOrderCreated(orderId: string) {
    setShowAddOrder(false);
    setJustCreated(orderId);
    router.refresh();
    setTimeout(() => setJustCreated(null), 6000);
  }

  return (
    <div>
      <StatsStrip>
        <StatItem label="Sell total this month" value={`$${totals.sell.toLocaleString()}`} />
        <StatItem label="Pending from client" value={`$${totals.pending.toLocaleString()}`} warn={totals.pending > 0} />
        <StatItem label="Payment received" value={`$${totals.received.toLocaleString()}`} />
        <StatItem label="Incentive (paid orders only)" value={`$${totals.incentiveUsd.toLocaleString()}`} />
      </StatsStrip>

      {justCreated && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
          Order <span className="font-semibold">{justCreated}</span> created.
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        {!lockedSalesPerson && (
          <select
            value={salesPerson}
            onChange={(e) => setSalesPerson(e.target.value)}
            className="rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-sm transition hover:border-slate-300 focus:border-brand-500 focus:bg-white focus:outline-none"
          >
            <option value="All">All sales people</option>
            {salesPeople.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
        <select
          value={payMonth}
          onChange={(e) => setPayMonth(e.target.value)}
          className="rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-sm transition hover:border-slate-300 focus:border-brand-500 focus:bg-white focus:outline-none"
        >
          <option value="All">All pay months</option>
          {payMonthOptions.map((pm) => (
            <option key={`${pm.endYear}-${pm.endMonth}`} value={pm.label}>
              {pm.label === currentMonthLabel ? `${pm.label} (current)` : pm.label}
            </option>
          ))}
        </select>
        <select
          value={incentiveFilter}
          onChange={(e) => setIncentiveFilter(e.target.value as typeof incentiveFilter)}
          className="rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-sm transition hover:border-slate-300 focus:border-brand-500 focus:bg-white focus:outline-none"
        >
          <option value="All">All incentive statuses</option>
          <option value="Not paid">Incentive: Not paid</option>
          <option value="Paid">Incentive: Paid</option>
        </select>
        <button
          type="button"
          onClick={() => setShowAddOrder(true)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-brand-700"
        >
          <span className="text-base leading-none">+</span>
          Add order
        </button>
      </div>

      <OrderTable
        orders={filtered}
        role="sales"
        showFinancials
        showCostPrice={showCostPrice}
        showInvoice
        canEditInvoice
        canEditSalesFields
        canEditPaymentStatus
        canDelete
        showLiveLinkColumns
        showProcessorFilter
      />

      {showAddOrder && (
        <AddOrderPanel
          salesPeople={lockedSalesPerson ? undefined : salesPeople}
          onClose={() => setShowAddOrder(false)}
          onCreated={handleOrderCreated}
        />
      )}
    </div>
  );
}
