"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import type { Order } from "@/lib/types";
import { getEffectivePayMonth, getPayMonthOptions, isLate, isOrderFinished } from "@/lib/business-rules";
import { updateOrderStatusAction, updateProcessorFieldAction } from "@/lib/order-actions";
import {
  PAYMENT_TO_VENDOR_OPTIONS,
  WRITING_OPTIONS,
} from "@/components/order-detail-drawer";
import ProcessorGrid, {
  type ColumnFilterProps,
  type SortKey,
  type SortState,
} from "@/components/processor-grid";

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

type FilterCol =
  | "website"
  | "dealType"
  | "processingStatus"
  | "linkStatus"
  | "paymentToVendor"
  | "writing";
const FILTER_COLS: FilterCol[] = [
  "website",
  "dealType",
  "processingStatus",
  "linkStatus",
  "paymentToVendor",
  "writing",
];
type BulkField = "processingStatus" | "paymentToVendor" | "writing";

function valueOrBlank(v: string | null | undefined): string {
  return v && v.trim() ? v : "(Blanks)";
}

function compareBySort(a: Order, b: Order, sort: SortState): number {
  const dir = sort.dir === "asc" ? 1 : -1;
  switch (sort.key) {
    case "ageDays":
      return (a.ageDays - b.ageDays) * dir;
    case "costPrice":
      return (a.costPrice - b.costPrice) * dir;
    case "liveDate":
      return (a.liveDate ?? "").localeCompare(b.liveDate ?? "") * dir;
    default:
      return String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? "")) * dir;
  }
}

function parseSort(raw: string | null): SortState | null {
  if (!raw) return null;
  const [key, dir] = raw.split(":");
  if (!key || (dir !== "asc" && dir !== "desc")) return null;
  return { key: key as SortKey, dir };
}

function parseColumnFilters(raw: string | null): Partial<Record<FilterCol, Set<string>>> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Partial<Record<FilterCol, string[]>>;
    const result: Partial<Record<FilterCol, Set<string>>> = {};
    for (const col of FILTER_COLS) {
      const vals = parsed[col];
      if (vals) result[col] = new Set(vals);
    }
    return result;
  } catch {
    return {};
  }
}

export default function ProcessorView({ orders, processors }: ProcessorViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [processor, setProcessor] = useState(() => searchParams.get("proc") ?? "All");
  const [payMonth, setPayMonth] = useState<string>(() => searchParams.get("month") ?? "All");
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [sort, setSort] = useState<SortState | null>(() => parseSort(searchParams.get("sort")));
  const [columnFilters, setColumnFilters] = useState<Partial<Record<FilterCol, Set<string>>>>(() =>
    parseColumnFilters(searchParams.get("cf"))
  );
  const [localEdits, setLocalEdits] = useState<Record<string, Partial<Order>>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkPending, setBulkPending] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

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
      linkStatus: make("linkStatus"),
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
        const haystack = `${o.orderId} ${o.website} ${o.processor} ${o.vendorName} ${o.targetUrl} ${o.anchorText}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      for (const col of FILTER_COLS) {
        const set = columnFilters[col];
        if (set && !set.has(valueOrBlank(o[col] as string))) return false;
      }
      return true;
    });
  }, [processorOrders, effectivePayMonth, search, columnFilters]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    return [...filtered].sort((a, b) => compareBySort(a, b, sort));
  }, [filtered, sort]);

  // Keep URL in sync with the current view (filters, search, sort, month) so a
  // refresh or a bookmark lands back on the same slice instead of starting over.
  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams();
      if (processor !== "All") params.set("proc", processor);
      if (effectivePayMonth !== "All") params.set("month", effectivePayMonth);
      if (search) params.set("q", search);
      if (sort) params.set("sort", `${sort.key}:${sort.dir}`);
      const cf: Partial<Record<FilterCol, string[]>> = {};
      for (const col of FILTER_COLS) {
        const set = columnFilters[col];
        if (set) cf[col] = Array.from(set);
      }
      if (Object.keys(cf).length > 0) params.set("cf", JSON.stringify(cf));

      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 400);
    return () => clearTimeout(handle);
  }, [processor, effectivePayMonth, search, sort, columnFilters, pathname, router]);

  function onSort(key: SortKey) {
    setSort((prev) => {
      if (prev?.key !== key) return { key, dir: "asc" };
      return { key, dir: prev.dir === "asc" ? "desc" : "asc" };
    });
  }

  // Selection only ever applies to rows currently on screen — if a filter
  // hides a previously-selected row, it drops out of bulk actions too.
  const visibleIds = useMemo(() => new Set(sorted.map((o) => o.orderId)), [sorted]);
  const visibleSelected = useMemo(
    () => new Set(Array.from(selected).filter((id) => visibleIds.has(id))),
    [selected, visibleIds]
  );
  const allVisibleSelected = sorted.length > 0 && sorted.every((o) => visibleSelected.has(o.orderId));

  function toggleSelect(orderId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }

  async function bulkApply(field: BulkField, value: string) {
    const ids = Array.from(visibleSelected);
    if (ids.length === 0) return;
    setBulkPending(true);
    setBulkError(null);
    let failures = 0;
    await Promise.all(
      ids.map(async (id) => {
        const res =
          field === "processingStatus"
            ? await updateOrderStatusAction(id, value)
            : await updateProcessorFieldAction(id, field, value);
        if (res.ok) {
          applyLocalEdit(id, { [field]: value, ...res.extra } as Partial<Order>);
        } else {
          failures += 1;
        }
      })
    );
    setBulkPending(false);
    setBulkError(failures > 0 ? `${failures} of ${ids.length} couldn't be updated.` : null);
    setSelected(new Set());
  }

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
          Click a row to edit it. Click a column heading to sort, or use the ▾ to filter — like in Sheets.
        </span>
        <span className="ml-auto whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
          {sorted.length} orders
        </span>
      </div>

      {/* Bulk action bar — only shown once something is selected */}
      {visibleSelected.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand-ink/20 bg-brand-ink/5 px-3 py-2 text-sm">
          <span className="font-medium text-slate-700">{visibleSelected.size} selected</span>
          <BulkSelect
            label="Set status"
            options={STATUS_OPTIONS}
            disabled={bulkPending}
            onPick={(v) => bulkApply("processingStatus", v)}
          />
          <BulkSelect
            label="Set payment to vendor"
            options={PAYMENT_TO_VENDOR_OPTIONS}
            disabled={bulkPending}
            onPick={(v) => bulkApply("paymentToVendor", v)}
          />
          <BulkSelect
            label="Set writing"
            options={WRITING_OPTIONS}
            disabled={bulkPending}
            onPick={(v) => bulkApply("writing", v)}
          />
          {bulkPending && <span className="text-xs text-slate-400">Applying…</span>}
          {bulkError && <span className="text-xs text-red-600">{bulkError}</span>}
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ml-auto text-xs text-slate-400 hover:text-slate-600"
          >
            Clear selection
          </button>
        </div>
      )}

      <ProcessorGrid
        orders={sorted}
        statusOptions={STATUS_OPTIONS}
        onSaved={(orderId, patch) => applyLocalEdit(orderId, patch)}
        filters={{
          website: filterProps("website"),
          dealType: filterProps("dealType"),
          processingStatus: filterProps("processingStatus"),
          linkStatus: filterProps("linkStatus"),
          paymentToVendor: filterProps("paymentToVendor"),
          writing: filterProps("writing"),
        }}
        sort={sort}
        onSort={onSort}
        selectedIds={visibleSelected}
        onToggleSelect={toggleSelect}
        allVisibleSelected={allVisibleSelected}
        onToggleSelectAll={toggleSelectAll}
      />
    </div>
  );
}

function BulkSelect({
  label,
  options,
  onPick,
  disabled,
}: {
  label: string;
  options: string[];
  onPick: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <select
      value=""
      disabled={disabled}
      onChange={(e) => {
        if (e.target.value) onPick(e.target.value);
        e.target.value = "";
      }}
      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm disabled:opacity-50"
    >
      <option value="" disabled>
        {label}…
      </option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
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
