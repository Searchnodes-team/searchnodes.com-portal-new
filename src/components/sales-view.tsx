"use client";

import { useMemo, useState } from "react";
import type { Order } from "@/lib/types";
import { getOrderPayMonth, incentiveFlagEquals } from "@/lib/business-rules";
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
  const [salesPerson, setSalesPerson] = useState(lockedSalesPerson ?? salesPeople[0] ?? "All");
  const [incentiveFilter, setIncentiveFilter] = useState<"All" | "Not paid" | "Paid">("All");
  const [payMonth, setPayMonth] = useState<string>("All");

  const personOrders = useMemo(
    () => orders.filter((o) => salesPerson === "All" || o.salesPerson === salesPerson),
    [orders, salesPerson]
  );

  const payMonthOptions = useMemo(() => {
    const labels = new Set<string>();
    personOrders.forEach((o) => {
      const pm = getOrderPayMonth(o, "sales");
      if (pm) labels.add(pm.label);
    });
    return ["All", ...Array.from(labels)];
  }, [personOrders]);

  const filtered = useMemo(() => {
    return personOrders.filter((o) => {
      if (payMonth !== "All") {
        const pm = getOrderPayMonth(o, "sales");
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
        acc.cost += o.costPrice;
        acc.profit += o.profit;
        acc.incentiveUsd += o.salesIncentiveUsd;
        return acc;
      },
      { sell: 0, cost: 0, profit: 0, incentiveUsd: 0 }
    );
  }, [filtered]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {!lockedSalesPerson && (
          <select
            value={salesPerson}
            onChange={(e) => setSalesPerson(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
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
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          {payMonthOptions.map((m) => (
            <option key={m} value={m}>
              {m === "All" ? "All pay months" : m}
            </option>
          ))}
        </select>
        <select
          value={incentiveFilter}
          onChange={(e) => setIncentiveFilter(e.target.value as typeof incentiveFilter)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="All">All incentive statuses</option>
          <option value="Not paid">Incentive: Not paid</option>
          <option value="Paid">Incentive: Paid</option>
        </select>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TotalCard label="Sell total" value={`$${totals.sell.toLocaleString()}`} />
        {showCostPrice && <TotalCard label="Cost total" value={`$${totals.cost.toLocaleString()}`} />}
        <TotalCard label="Profit" value={`$${totals.profit.toLocaleString()}`} />
        <TotalCard label="Incentive (USD)" value={`$${totals.incentiveUsd.toLocaleString()}`} />
      </div>

      <OrderTable
        orders={filtered}
        role="sales"
        showFinancials
        showCostPrice={showCostPrice}
        showInvoice
        canEditInvoice
      />
    </div>
  );
}

function TotalCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-lg font-semibold text-slate-900">{value}</div>
    </div>
  );
}
