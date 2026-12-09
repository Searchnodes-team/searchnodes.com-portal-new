"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import type { Order } from "@/lib/types";
import { getEffectivePayMonth, getPayMonthOptions, isLate, isOrderFinished } from "@/lib/business-rules";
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
  const [payMonth, setPayMonth] = useState<string>("All");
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

  // Pay-month cycles run the 11th to the 10th. This list always includes the cycle
  // in progress right now (even with zero orders in it yet) and rolls any unfinished
  // order from a closed cycle forward into the current one automatically.
  const payMonthOptions = useMemo(
    () => getPayMonthOptions(processorOrders, "processor"),
    [processorOrders]
  );

  // If the processor filter changes and the previously selected month no longer
  // exists for them, fall back to "All" rather than hiding everything silently.
  const effectivePayMonth = payMonthOptions.some((pm) => pm.label === payMonth) ? payMonth : "All";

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
      if (effectivePayMonth !== "All") {
        const pm = getEffectivePayMonth(o, "processor");
        if (!pm || pm.label !== effectivePayMonth) return false;
      }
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
  }, [processorOrders, effectivePayMonth, search, columnFilters]);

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
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TotalCard label="Active orders" value={totals.active.toLocaleString()} accent="indigo" />
        <TotalCard
          label="Late (>5d)"
          value={totals.late.toLocaleString()}
          tone={totals.late > 0 ? "danger" : "default"}
          accent="rose"
        />
        <TotalCard label="Cost total" value={`$${totals.cost.toLocaleString()}`} accent="emerald" />
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative">
          <svg
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            viewBox="0 0 20 20"
            fill="none"
          >
            <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M14 14L17.5 17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, site, vendor…"
            className="w-64 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-sm transition focus:border-brand-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-ink/10"
          />
        </div>
        {processors.length > 1 && (
          <select
            value={processor}
            onChange={(e) => setProcessor(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm transition hover:border-slate-300 focus:border-brand-ink focus:bg-white focus:outline-none"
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
          value={effectivePayMonth}
          onChange={(e) => setPayMonth(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm transition hover:border-slate-300 focus:border-brand-ink focus:bg-white focus:outline-none"
        >
          <option value="All">All pay months</option>
          {payMonthOptions.map((pm) => (
            <option key={`${pm.endYear}-${pm.endMonth}`} value={pm.label}>
              {pm.label}
            </option>
          ))}
        </select>
        <span className="hidden text-xs text-slate-400 sm:inline">
          Use the ▾ on a column heading to filter it, like in Sheets.
        </span>
        <span className="ml-auto whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
          {filtered.length} orders
        </span>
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

const ACCENT_BORDER: Record<"indigo" | "rose" | "emerald", string> = {
  indigo: "before:bg-indigo-500",
  rose: "before:bg-rose-500",
  emerald: "before:bg-emerald-500",
};

function TotalCard({
  label,
  value,
  tone = "default",
  accent = "indigo",
}: {
  label: string;
  value: string;
  tone?: "default" | "danger";
  accent?: "indigo" | "rose" | "emerald";
}) {
  return (
    <div
      className={clsx(
        "relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm",
        "before:absolute before:inset-y-0 before:left-0 before:w-1",
        ACCENT_BORDER[accent]
      )}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div
        className={clsx(
          "mt-1 text-xl font-semibold",
          tone === "danger" ? "text-red-600" : "text-slate-900"
        )}
      >
        {value}
      </div>
    </div>
  );
}
