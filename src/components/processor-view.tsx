"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import type { Order } from "@/lib/types";
import { isLate, isOrderFinished } from "@/lib/business-rules";
import ProcessorGrid, { type ColumnFilterProps } from "@/components/processor-grid";

interface ProcessorViewProps {
  orders: Order[]; // already stripped of sell price / profit
  processors: string[];
}

export const STATUS_OPTIONS = [
  "Not started",
  "Writing article",
  "In progress",
  "Waiting for advance payment",
  "Waiting for new deal",
  "Live",
  "Request rejected",
];

type FilterCol = "website" | "dealType" | "processingStatus" | "paymentToVendor" | "writing";
const FILTER_COLS: FilterCol[] = ["website", "dealType", "processingStatus", "paymentToVendor", "writing"];

function valueOrBlank(v: string | null | undefined): string {
  return v && v.trim() ? v : "(Blanks)";
}

export default function ProcessorView({ orders, processors }: ProcessorViewProps) {
  const [processor, setProcessor] = useState("All");
  const [search, setSearch] = useState("");
  const [columnFilters, setColumnFilters] = useState<Partial<Record<FilterCol, Set<string>>>>({});
  const [localEdits, setLocalEdits] = useState<Record<string, Partial<Order>>>({});

  const liveOrders = useMemo(
    () => orders.map((o) => (localEdits[o.orderId] ? { ...o, ...localEdits[o.orderId] } : o)),
    [orders, localEdits]
  );

  function applyLocalEdit(orderId: string, patch: Partial<Order>) {
    setLocalEdits((prev) => ({ ...prev, [orderId]: { ...prev[orderId], ...patch } }));
  }

  const processorOrders = useMemo(
    () => liveOrders.filter((o) => processor === "All" || o.processor === processor),
    [liveOrders, processor]
  );

  const columnOptions = useMemo(() => {
    const make = (key: FilterCol) =>
      Array.from(new Set(processorOrders.map((o) => valueOrBlank(o[key] as string)))).sort();
    return {
      website: make("website"),
      dealType: make("dealType"),
      processingStatus: make("processingStatus"),
      paymentToVendor: make("paymentToVendor"),
      writing: make("writing"),
    };
  }, [processorOrders]);

  function setColumnFilter(col: FilterCol, next: Set<string> | undefined) {
    setColumnFilters((prev) => ({ ...prev, [col]: next }));
  }

  const filtered = useMemo(() => {
    return processorOrders.filter((o) => {
      if (search) {
        const haystack = `${o.orderId} ${o.website} ${o.processor} ${o.vendorName}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      for (const col of FILTER_COLS) {
        const set = columnFilters[col];
        if (set && !set.has(valueOrBlank(o[col] as string))) return false;
      }
      return true;
    });
  }, [processorOrders, search, columnFilters]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, o) => {
        acc.cost += o.costPrice;
        if (!isOrderFinished(o)) acc.active += 1;
        if (isLate(o)) acc.late += 1;
        return acc;
      },
      { cost: 0, active: 0, late: 0 }
    );
  }, [filtered]);

  const filterProps = (col: FilterCol): ColumnFilterProps => ({
    options: columnOptions[col],
    selected: columnFilters[col],
    onChange: (next) => setColumnFilter(col, next),
  });

  return (
    <div>
      {/* Stat tiles — incentive figures live on the Admin dashboard only */}
      <div className="mb-5 grid grid-cols-3 gap-3">
        <TotalCard label="Active orders" value={totals.active.toLocaleString()} />
        <TotalCard
          label="Late (>5d)"
          value={totals.late.toLocaleString()}
          tone={totals.late > 0 ? "danger" : "default"}
        />
        <TotalCard label="Cost total" value={`$${totals.cost.toLocaleString()}`} />
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order, site, vendor…"
          className="w-64 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />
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
        <span className="text-xs text-slate-400">
          Use the ▾ on a column heading to filter it, like in Sheets.
        </span>
        <span className="ml-auto text-sm text-slate-400">{filtered.length} orders</span>
      </div>

      <ProcessorGrid
        orders={filtered}
        statusOptions={STATUS_OPTIONS}
        onSaved={(orderId, patch) => applyLocalEdit(orderId, patch)}
        filters={{
          website: filterProps("website"),
          dealType: filterProps("dealType"),
          processingStatus: filterProps("processingStatus"),
          paymentToVendor: filterProps("paymentToVendor"),
          writing: filterProps("writing"),
        }}
      />
    </div>
  );
}

function TotalCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "danger";
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div
        className={clsx(
          "mt-1 text-lg font-semibold",
          tone === "danger" ? "text-red-600" : "text-slate-900"
        )}
      >
        {value}
      </div>
    </div>
  );
}
