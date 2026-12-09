"use client";

import { useMemo, useState } from "react";
import type { Order } from "@/lib/types";
import { getOrderPayMonth, incentiveFlagEquals } from "@/lib/business-rules";
import OrderTable from "@/components/order-table";

interface ProcessorViewProps {
  orders: Order[]; // already stripped of sell price / profit
  processors: string[];
}

export default function ProcessorView({ orders, processors }: ProcessorViewProps) {
  const [processor, setProcessor] = useState("All");
  const [incentiveFilter, setIncentiveFilter] = useState<"All" | "Not paid" | "Paid">("All");
  const [payMonth, setPayMonth] = useState<string>("All");

  const processorOrders = useMemo(
    () => orders.filter((o) => processor === "All" || o.processor === processor),
    [orders, processor]
  );

  const payMonthOptions = useMemo(() => {
    const labels = new Set<string>();
    processorOrders.forEach((o) => {
      const pm = getOrderPayMonth(o, "processor");
      if (pm) labels.add(pm.label);
    });
    return ["All", ...Array.from(labels)];
  }, [processorOrders]);

  const filtered = useMemo(() => {
    return processorOrders.filter((o) => {
      if (payMonth !== "All") {
        const pm = getOrderPayMonth(o, "processor");
        if (!pm || pm.label !== payMonth) return false;
      }
      if (incentiveFilter !== "All") {
        if (!incentiveFlagEquals(o.processorIncentivePaidFlag, incentiveFilter)) return false;
      }
      return true;
    });
  }, [processorOrders, payMonth, incentiveFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, o) => {
        acc.cost += o.costPrice;
        acc.incentivePkr += o.incentivePkr;
        return acc;
      },
      { cost: 0, incentivePkr: 0 }
    );
  }, [filtered]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {processors.length > 1 && (
          <select
            value={processor}
            onChange={(e) => setProcessor(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="All">All processors</option>
            {processors.map((p) => (
              <option key={p} value={p}>
                {p}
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
        <TotalCard label="Cost total" value={`$${totals.cost.toLocaleString()}`} />
        <TotalCard label="Incentive (PKR)" value={`₨${totals.incentivePkr.toLocaleString()}`} />
      </div>

      <OrderTable orders={filtered} role="processor" showFinancials={false} showCostPrice canEditStatus />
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
