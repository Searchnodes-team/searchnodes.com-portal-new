"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { Order, Role } from "@/lib/types";
import {
  formatDisplayDate,
  getOrderWarnings,
  isAdvanceRequested,
  isLate,
  isOrderFinished,
} from "@/lib/business-rules";
import { Badge, AgeBadge } from "@/components/badge";
import OrderDetailDrawer from "@/components/order-detail-drawer";
import { updateOrderStatusAction } from "@/lib/order-actions";

const DEFAULT_STATUS_OPTIONS = [
  "Not started",
  "Writing article",
  "In progress",
  "Waiting for advance payment",
  "Waiting for new deal",
  "Live",
  "Request rejected",
];

const BLANK = "(Blanks)";

/** Columns with a Sheets-style ▾ filter in the header, instead of a separate
 *  toolbar dropdown per column. */
type FilterCol = "website" | "salesPerson" | "processor" | "processingStatus";
const FILTER_COLS: FilterCol[] = ["website", "salesPerson", "processor", "processingStatus"];

/** Columns a click on the header will sort by, spreadsheet-style. */
type SortKey =
  | "orderId"
  | "ageDays"
  | "client"
  | "website"
  | "salesPerson"
  | "processor"
  | "processingStatus"
  | "sellPrice"
  | "costPrice"
  | "liveDate";

interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

function valueOrBlank(v: string | null | undefined): string {
  return v && v.trim() ? v : BLANK;
}

function compareBySort(a: Order, b: Order, sort: SortState): number {
  const dir = sort.dir === "asc" ? 1 : -1;
  switch (sort.key) {
    case "ageDays":
      return (a.ageDays - b.ageDays) * dir;
    case "sellPrice":
      return (a.sellPrice - b.sellPrice) * dir;
    case "costPrice":
      return (a.costPrice - b.costPrice) * dir;
    case "liveDate":
      return (a.liveDate ?? "").localeCompare(b.liveDate ?? "") * dir;
    default:
      return String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? "")) * dir;
  }
}

interface OrderTableProps {
  orders: Order[];
  role: Role;
  /** Show the sell price column. Admin + accountant always; sales always (cost is separate). */
  showFinancials: boolean;
  /** Show the cost price column. Admin/accountant/processor/outreacher always; sales only if admin granted it to that person. */
  showCostPrice: boolean;
  /** Show the invoice column (to-client / from-vendor). Admin, accountant, sales. */
  showInvoice?: boolean;
  /** Admin, or processor viewing the Processor dashboard, can change processing status directly. */
  canEditStatus?: boolean;
  /** Admin, accountant, or a sales person (on their own orders) can fill in invoice numbers. */
  canEditInvoice?: boolean;
  /** Admin, or processor viewing the Processor dashboard: vendor details, cost price,
   *  vendor payment, live link, writing status, processor notes. */
  canEditProcessorFields?: boolean;
  /** Admin, or a sales person on their own order: client, website, deal type,
   *  target URL, anchor text, article/details, sell price. */
  canEditSalesFields?: boolean;
  /** Admin, accountant, or a sales person on their own order: payment from
   *  client and the date it was paid. */
  canEditPaymentStatus?: boolean;
  /** Admin (any order), or a sales person (their own order): delete it outright. */
  canDelete?: boolean;
  /** Adds Target URL / Anchor text / Live URL / Link status columns. */
  showLiveLinkColumns?: boolean;
}

export default function OrderTable({
  orders,
  role,
  showFinancials,
  showCostPrice,
  showInvoice = false,
  canEditStatus = false,
  canEditInvoice = false,
  canEditProcessorFields = false,
  canEditSalesFields = false,
  canEditPaymentStatus = false,
  canDelete = false,
  showLiveLinkColumns = false,
}: OrderTableProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [columnFilters, setColumnFilters] = useState<Partial<Record<FilterCol, Set<string>>>>({});
  const [sort, setSort] = useState<SortState | null>(null);
  const [showFinished, setShowFinished] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Optimistic local edits, keyed by order ID, layered on top of `orders` so
  // a save shows up instantly while the server copy catches up in the
  // background via router.refresh().
  const [localEdits, setLocalEdits] = useState<Record<string, Partial<Order>>>({});
  // Deleted orders disappear immediately rather than waiting on the server
  // round-trip + revalidation to catch up.
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());

  const displayed = useMemo(
    () =>
      orders
        .filter((o) => !deletedIds.has(o.orderId))
        .map((o) => (localEdits[o.orderId] ? { ...o, ...localEdits[o.orderId] } : o)),
    [orders, localEdits, deletedIds]
  );

  function applyLocalEdit(orderId: string, patch: Partial<Order>) {
    setLocalEdits((prev) => ({ ...prev, [orderId]: { ...prev[orderId], ...patch } }));
    router.refresh();
  }

  function handleDeleted(orderId: string) {
    setDeletedIds((prev) => new Set(prev).add(orderId));
    setSelectedId(null);
    router.refresh();
  }

  function toggleSort(key: SortKey) {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  }

  const statusOptions = useMemo(() => {
    const set = new Set([...DEFAULT_STATUS_OPTIONS, ...displayed.map((o) => o.processingStatus)]);
    return Array.from(set);
  }, [displayed]);

  const columnOptions = useMemo(() => {
    const make = (key: FilterCol) =>
      Array.from(new Set(displayed.map((o) => valueOrBlank(o[key] as string)))).sort();
    return {
      website: make("website"),
      salesPerson: make("salesPerson"),
      processor: make("processor"),
      processingStatus: make("processingStatus"),
    };
  }, [displayed]);

  function setColumnFilter(col: FilterCol, next: Set<string> | undefined) {
    setColumnFilters((prev) => ({ ...prev, [col]: next }));
  }

  const filterProps = (col: FilterCol): ColumnFilterProps => ({
    options: columnOptions[col],
    selected: columnFilters[col],
    onChange: (next) => setColumnFilter(col, next),
  });

  const filtered = useMemo(() => {
    return displayed.filter((o) => {
      const finished = isOrderFinished(o);
      if (finished && !showFinished) return false;
      for (const col of FILTER_COLS) {
        const set = columnFilters[col];
        if (set && !set.has(valueOrBlank(o[col] as string))) return false;
      }
      if (search) {
        const haystack = `${o.orderId} ${o.client} ${o.website} ${o.salesPerson} ${o.processor}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [displayed, columnFilters, search, showFinished]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    return [...filtered].sort((a, b) => compareBySort(a, b, sort));
  }, [filtered, sort]);

  const selected = selectedId ? displayed.find((o) => o.orderId === selectedId) ?? null : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order ID, client, site, sales, processor…"
          className="w-72 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={showFinished}
            onChange={(e) => setShowFinished(e.target.checked)}
          />
          Show finished
        </label>
        <span className="ml-auto text-sm text-slate-400">{sorted.length} orders</span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <Th label="Order ID" sortKey="orderId" sort={sort} onSort={toggleSort} />
              <Th label="Age" sortKey="ageDays" sort={sort} onSort={toggleSort} />
              <Th label="Client" sortKey="client" sort={sort} onSort={toggleSort} />
              <Th label="Website" sortKey="website" sort={sort} onSort={toggleSort} filter={filterProps("website")} />
              <Th label="Sales" sortKey="salesPerson" sort={sort} onSort={toggleSort} filter={filterProps("salesPerson")} />
              <Th label="Processor" sortKey="processor" sort={sort} onSort={toggleSort} filter={filterProps("processor")} />
              <Th
                label="Status"
                sortKey="processingStatus"
                sort={sort}
                onSort={toggleSort}
                filter={filterProps("processingStatus")}
              />
              {showFinancials && (
                <Th label="Sell" sortKey="sellPrice" sort={sort} onSort={toggleSort} align="right" />
              )}
              {showCostPrice && (
                <Th label="Cost" sortKey="costPrice" sort={sort} onSort={toggleSort} align="right" />
              )}
              {showInvoice && (
                <th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Invoice</th>
              )}
              <Th label="Live date" sortKey="liveDate" sort={sort} onSort={toggleSort} />
              {showLiveLinkColumns && (
                <>
                  <th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Target URL</th>
                  <th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Anchor text</th>
                  <th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Live URL</th>
                  <th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Link status</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {sorted.map((o) => {
              const late = isLate(o);
              const advance = isAdvanceRequested(o);
              const warnings = getOrderWarnings(o);
              const rowTint = advance ? "bg-orange-50" : late ? "bg-red-50" : undefined;
              return (
                <tr
                  key={o.orderId}
                  onClick={() => setSelectedId(o.orderId)}
                  className={clsx(
                    "cursor-pointer border-l-4",
                    late
                      ? "border-l-red-400"
                      : advance
                        ? "border-l-amber-400"
                        : "border-l-transparent",
                    rowTint ? rowTint : "hover:bg-slate-50"
                  )}
                >
                  <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">
                    <span className="inline-flex items-center gap-1.5">
                      {o.orderId}
                      {warnings.length > 0 && (
                        <span
                          title={warnings.join(" ")}
                          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold leading-none text-amber-600"
                        >
                          !
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <AgeBadge days={o.ageDays} late={late} />
                  </td>
                  <td className="px-3 py-2 text-slate-700">{o.client}</td>
                  <td className="px-3 py-2 text-slate-700">{o.website}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">{o.salesPerson}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">{o.processor}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {canEditStatus ? (
                      <StatusSelect
                        orderId={o.orderId}
                        value={o.processingStatus}
                        options={statusOptions}
                        onSaved={(status) => applyLocalEdit(o.orderId, { processingStatus: status })}
                      />
                    ) : (
                      <Badge>{o.processingStatus}</Badge>
                    )}
                  </td>
                  {showFinancials && (
                    <td className="whitespace-nowrap px-3 py-2 text-right text-slate-700">${o.sellPrice}</td>
                  )}
                  {showCostPrice && (
                    <td className="whitespace-nowrap px-3 py-2 text-right text-slate-700">${o.costPrice}</td>
                  )}
                  {showInvoice && (
                    <td className="px-3 py-2 text-slate-500">
                      <InvoiceValue value={o.invoiceToClient} />
                    </td>
                  )}
                  <td className="whitespace-nowrap px-3 py-2 text-slate-500">{formatDisplayDate(o.liveDate)}</td>
                  {showLiveLinkColumns && (
                    <>
                      <td className="px-3 py-2">
                        <TruncatedLink url={o.targetUrl} />
                      </td>
                      <td className="max-w-[12rem] truncate px-3 py-2 text-slate-700">
                        {o.anchorText || <Muted />}
                      </td>
                      <td className="px-3 py-2">
                        <TruncatedLink url={o.liveUrl} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge>{o.linkStatus || "Not checked"}</Badge>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
            {sorted.length === 0 && (
              <tr>
                <td
                  colSpan={
                    7 +
                    (showFinancials ? 1 : 0) +
                    (showCostPrice ? 1 : 0) +
                    (showInvoice ? 1 : 0) +
                    1 +
                    (showLiveLinkColumns ? 4 : 0)
                  }
                  className="px-3 py-8 text-center text-slate-400"
                >
                  No orders match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <OrderDetailDrawer
          order={selected}
          showFinancials={showFinancials}
          showCostPrice={showCostPrice}
          showInvoice={showInvoice}
          canEditStatus={canEditStatus}
          canEditInvoice={canEditInvoice}
          canEditProcessorFields={canEditProcessorFields}
          canEditSalesFields={canEditSalesFields}
          canEditPaymentStatus={canEditPaymentStatus}
          canDelete={canDelete}
          statusOptions={statusOptions}
          onSaved={(patch) => applyLocalEdit(selected.orderId, patch)}
          onDeleted={() => handleDeleted(selected.orderId)}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

function Muted() {
  return <span className="text-slate-300">-</span>;
}

/** Invoice values are sometimes a link (to a PDF, a Google Doc, a payment
 *  receipt) and sometimes just a number/reference — only the former should
 *  be rendered as a clickable link. */
function InvoiceValue({ value }: { value: string }) {
  if (!value) return <Muted />;
  if (/^https?:\/\//i.test(value.trim())) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="block max-w-[10rem] truncate text-brand-600 hover:underline"
      >
        {value}
      </a>
    );
  }
  return <>{value}</>;
}

function TruncatedLink({ url }: { url: string }) {
  if (!url) return <Muted />;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="block max-w-[12rem] truncate text-brand-600 hover:underline"
    >
      {url}
    </a>
  );
}

export interface ColumnFilterProps {
  /** Every distinct value present in this column (blanks shown as "(Blanks)"). */
  options: string[];
  /** Which values currently pass the filter. undefined = no filter, show everything. */
  selected: Set<string> | undefined;
  onChange: (next: Set<string> | undefined) => void;
}

function Th({
  label,
  filter,
  sortKey,
  sort,
  onSort,
  align = "left",
}: {
  label: string;
  filter?: ColumnFilterProps;
  sortKey?: SortKey;
  sort?: SortState | null;
  onSort?: (key: SortKey) => void;
  align?: "left" | "right";
}) {
  return (
    <th
      className={clsx(
        "whitespace-nowrap px-3 py-2 font-medium text-slate-500",
        align === "right" ? "text-right" : "text-left"
      )}
    >
      <span className={clsx("inline-flex items-center gap-1", align === "right" && "flex-row-reverse")}>
        {sortKey && onSort ? (
          <SortButton label={label} active={sort?.key === sortKey} dir={sort?.dir} onClick={() => onSort(sortKey)} />
        ) : (
          label
        )}
        {filter && <ColumnFilterButton {...filter} />}
      </span>
    </th>
  );
}

function SortButton({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active?: boolean;
  dir?: "asc" | "desc";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex items-center gap-0.5 hover:text-slate-700"
    >
      {label}
      <span className={clsx("text-[9px] leading-none", active ? "text-brand-600" : "text-slate-300")}>
        {active ? (dir === "asc" ? "▲" : "▼") : "↕"}
      </span>
    </button>
  );
}

function ColumnFilterButton({ options, selected, onChange }: ColumnFilterProps) {
  const [open, setOpen] = useState(false);
  const active = selected !== undefined;
  const effectiveSelected = selected ?? new Set(options);

  function toggle(opt: string) {
    const next = new Set(effectiveSelected);
    if (next.has(opt)) next.delete(opt);
    else next.add(opt);
    onChange(next.size === options.length ? undefined : next);
  }

  return (
    <span className="relative inline-block font-normal" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={clsx(
          "rounded px-1 text-[10px] leading-none",
          active ? "text-brand-600" : "text-slate-400 hover:text-slate-600"
        )}
        title="Filter this column"
      >
        ▾{active && <span className="ml-0.5 inline-block h-1 w-1 rounded-full bg-brand-500 align-middle" />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 z-20 mt-1 w-48 rounded-md border border-slate-200 bg-white p-2 font-normal text-slate-700 shadow-lg">
            <div className="mb-1 flex justify-between text-[11px]">
              <button className="text-brand-600 hover:underline" onClick={() => onChange(undefined)}>
                Select all
              </button>
              <button className="text-slate-400 hover:underline" onClick={() => onChange(new Set())}>
                Clear
              </button>
            </div>
            <div className="max-h-48 space-y-0.5 overflow-y-auto">
              {options.map((opt) => (
                <label
                  key={opt}
                  className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-xs hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={effectiveSelected.has(opt)}
                    onChange={() => toggle(opt)}
                  />
                  {opt}
                </label>
              ))}
            </div>
          </div>
        </>
      )}
    </span>
  );
}

function StatusSelect({
  orderId,
  value,
  options,
  onSaved,
}: {
  orderId: string;
  value: string;
  options: string[];
  onSaved: (status: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(next: string) {
    setError(null);
    startTransition(async () => {
      const res = await updateOrderStatusAction(orderId, next);
      if (res.ok) {
        onSaved(next);
      } else {
        setError(res.error ?? "Could not save.");
      }
    });
  }

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => handleChange(e.target.value)}
        className={clsx(
          "rounded-md border border-slate-300 px-2 py-1 text-xs",
          pending && "opacity-60"
        )}
      >
        {!options.includes(value) && <option value={value}>{value}</option>}
        {options.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
    </div>
  );
}
