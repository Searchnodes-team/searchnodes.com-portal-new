"use client";

import { useState, type ReactNode } from "react";
import type { Order } from "@/lib/types";
import { AgeBadge } from "@/components/badge";
import { formatDisplayDate, getOrderWarnings, isAdvanceRequested, isLate } from "@/lib/business-rules";
import clsx from "clsx";
import {
  StatusEditor,
  SelectEditor,
  TextEditor,
  NumberEditor,
  DateEditor,
  InvoiceEditor,
  LinkStatusEditor,
  DEAL_TYPE_OPTIONS,
  PAYMENT_TO_VENDOR_OPTIONS,
  WRITING_OPTIONS,
} from "@/components/order-detail-drawer";

export interface ColumnFilterProps {
  /** Every distinct value present in this column (blanks shown as "(Blanks)"). */
  options: string[];
  /** Which values currently pass the filter. undefined = no filter, show everything. */
  selected: Set<string> | undefined;
  onChange: (next: Set<string> | undefined) => void;
}

/** Columns a processor can sort the grid by, click-to-toggle like a spreadsheet. */
export type SortKey =
  | "orderId"
  | "ageDays"
  | "website"
  | "dealType"
  | "costPrice"
  | "processingStatus"
  | "liveDate"
  | "linkStatus"
  | "paymentToVendor"
  | "writing";

export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

const TOTAL_COLS = 17;

// Status pills are a colored dot + plain text rather than a solid block of
// color, so a dense row of them reads calmer and more like a native
// spreadsheet/ops tool than a wall of SaaS badges.
const STATUS_DOT: Record<string, string> = {
  "Not started": "bg-slate-400",
  "Writing article": "bg-sky-500",
  "In progress": "bg-sky-500",
  "Waiting for advance payment": "bg-amber-500",
  "Waiting for new deal": "bg-amber-500",
  Live: "bg-emerald-500",
  "Request rejected": "bg-rose-500",
};
const PAYMENT_DOT: Record<string, string> = {
  Pending: "bg-slate-400",
  "Advance requested": "bg-amber-500",
  Done: "bg-emerald-500",
};
const WRITING_DOT: Record<string, string> = {
  "Not started": "bg-slate-400",
  "In progress": "bg-sky-500",
  Done: "bg-emerald-500",
};
const LINK_STATUS_DOT: Record<string, string> = {
  OK: "bg-emerald-500",
  REMOVED: "bg-rose-500",
  CHANGED: "bg-amber-500",
  "PAGE DOWN": "bg-rose-500",
};

/**
 * Processor's "sheet view": every column the Processing sheet had, plus
 * target URL / anchor text / link-check status. Rows show plain, readable
 * values — click anywhere on a row (other than its checkbox or a link) to
 * open an edit panel for it right below the row, instead of every cell
 * being its own input box. Column headers with a ▾ work like a Google
 * Sheets filter; clicking a sortable header's label sorts by it. The
 * header row and the Order ID column stay pinned while scrolling.
 */
export default function ProcessorGrid({
  orders,
  statusOptions,
  onSaved,
  filters,
  sort,
  onSort,
  selectedIds,
  onToggleSelect,
  allVisibleSelected,
  onToggleSelectAll,
}: {
  orders: Order[];
  statusOptions: string[];
  onSaved: (orderId: string, patch: Partial<Order>) => void;
  filters: {
    website: ColumnFilterProps;
    dealType: ColumnFilterProps;
    processingStatus: ColumnFilterProps;
    linkStatus: ColumnFilterProps;
    paymentToVendor: ColumnFilterProps;
    writing: ColumnFilterProps;
  };
  sort: SortState | null;
  onSort: (key: SortKey) => void;
  selectedIds: Set<string>;
  onToggleSelect: (orderId: string) => void;
  allVisibleSelected: boolean;
  onToggleSelectAll: () => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const expandedOrder = expandedId ? orders.find((o) => o.orderId === expandedId) ?? null : null;

  function toggleExpanded(orderId: string) {
    setExpandedId((prev) => (prev === orderId ? null : orderId));
  }

  return (
    <>
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="sticky top-0 z-20 bg-brand-50/70">
          <tr>
            <th className="sticky left-0 z-30 whitespace-nowrap bg-brand-50/70 px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-brand-700/80">
              <span className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={onToggleSelectAll}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                  aria-label="Select all visible orders"
                />
                <SortButton
                  label="Order ID"
                  active={sort?.key === "orderId"}
                  dir={sort?.dir}
                  onClick={() => onSort("orderId")}
                />
              </span>
            </th>
            <Th sortKey="ageDays" sort={sort} onSort={onSort}>
              Age
            </Th>
            <Th filter={filters.website} sortKey="website" sort={sort} onSort={onSort}>
              Website
            </Th>
            <Th>Target URL</Th>
            <Th>Anchor text</Th>
            <Th filter={filters.dealType} sortKey="dealType" sort={sort} onSort={onSort}>
              Deal type
            </Th>
            <Th>Vendor</Th>
            <Th>Vendor contact</Th>
            <Th align="right" sortKey="costPrice" sort={sort} onSort={onSort}>
              Cost
            </Th>
            <Th filter={filters.processingStatus} sortKey="processingStatus" sort={sort} onSort={onSort}>
              Status
            </Th>
            <Th>Live URL</Th>
            <Th sortKey="liveDate" sort={sort} onSort={onSort}>
              Live date
            </Th>
            <Th filter={filters.linkStatus} sortKey="linkStatus" sort={sort} onSort={onSort}>
              Link status
            </Th>
            <Th>Invoice from vendor</Th>
            <Th filter={filters.paymentToVendor} sortKey="paymentToVendor" sort={sort} onSort={onSort}>
              Payment to vendor
            </Th>
            <Th filter={filters.writing} sortKey="writing" sort={sort} onSort={onSort}>
              Writing
            </Th>
            <Th>Notes</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {orders.map((o) => {
            const late = isLate(o);
            const warnings = getOrderWarnings(o);
            const rowTint = isAdvanceRequested(o) ? "bg-orange-50" : late ? "bg-red-50" : "bg-white";
            const checked = selectedIds.has(o.orderId);
            const expanded = expandedId === o.orderId;
            return (
              <tr
                key={o.orderId}
                onClick={() => toggleExpanded(o.orderId)}
                  className={clsx(
                    "cursor-pointer",
                    rowTint === "bg-white" ? "hover:bg-brand-50/60" : rowTint,
                    expanded && "bg-brand-50"
                  )}
                >
                  <td
                    className={clsx(
                      "sticky left-0 z-10 whitespace-nowrap px-3 py-2 font-medium text-slate-800",
                      expanded ? "bg-brand-50" : rowTint
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => onToggleSelect(o.orderId)}
                        className="h-3.5 w-3.5 rounded border-slate-300"
                        aria-label={`Select order ${o.orderId}`}
                      />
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
                  <td className="px-3 py-2">
                    <AgeBadge days={o.ageDays} late={late} />
                  </td>
                  <td className="min-w-[10rem] px-3 py-2 text-slate-700">{o.website}</td>
                  <td className="max-w-[11rem] px-3 py-2">
                    <LinkText url={o.targetUrl} />
                  </td>
                  <td className="max-w-[9rem] truncate px-3 py-2 text-slate-600" title={o.anchorText}>
                    {o.anchorText || <Muted />}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{o.dealType || <Muted />}</td>
                  <td className="max-w-[8rem] truncate px-3 py-2 text-slate-700" title={o.vendorName}>
                    {o.vendorName || <Muted />}
                  </td>
                  <td className="max-w-[9rem] truncate px-3 py-2 text-slate-700" title={o.vendorContact}>
                    {o.vendorContact || <Muted />}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-800">${o.costPrice.toLocaleString()}</td>
                  <td className="px-3 py-2">
                    <Pill value={o.processingStatus} dots={STATUS_DOT} />
                  </td>
                  <td className="max-w-[11rem] px-3 py-2">
                    <LinkText url={o.liveUrl} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDisplayDate(o.liveDate)}</td>
                  <td className="px-3 py-2">
                    <Pill value={o.linkStatus} dots={LINK_STATUS_DOT} fallback="Not checked" />
                    <div className="mt-0.5 whitespace-nowrap text-[11px] text-slate-400">
                      {o.lastLinkCheck ? formatDisplayDate(o.lastLinkCheck) : "never checked"}
                    </div>
                  </td>
                  <td className="max-w-[8rem] truncate px-3 py-2 text-slate-700" title={o.invoiceFromVendor}>
                    {o.invoiceFromVendor || <Muted />}
                  </td>
                  <td className="px-3 py-2">
                    <Pill value={o.paymentToVendor} dots={PAYMENT_DOT} />
                  </td>
                  <td className="px-3 py-2">
                    <Pill value={o.writing} dots={WRITING_DOT} />
                  </td>
                  <td className="max-w-[10rem] truncate px-3 py-2 text-slate-600" title={o.processorNotes}>
                    {o.processorNotes || <Muted />}
                  </td>
                </tr>
            );
          })}
          {orders.length === 0 && (
            <tr>
              <td colSpan={TOTAL_COLS} className="px-3 py-8 text-center text-slate-400">
                No orders match.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>

    {expandedOrder && (
      <div
        className="fixed inset-0 z-50 flex justify-end bg-brand-ink/40 backdrop-blur-[2px]"
        onClick={() => setExpandedId(null)}
      >
        <div
          className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="shrink-0 bg-brand-ink px-6 py-5 text-white">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{expandedOrder.orderId}</h2>
                <p className="mt-0.5 text-sm text-white/60">{expandedOrder.website}</p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedId(null)}
                className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="mt-3 flex items-center gap-4">
              <Pill value={expandedOrder.processingStatus} dots={STATUS_DOT} />
              <Pill value={expandedOrder.linkStatus} dots={LINK_STATUS_DOT} fallback="Not checked" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            <div className="mb-6 grid grid-cols-1 gap-3 rounded-xl bg-brand-50/70 p-3 text-sm sm:grid-cols-2">
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-brand-700/70">Target URL</div>
                <div className="mt-0.5 break-all text-slate-700">{expandedOrder.targetUrl || "-"}</div>
              </div>
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-brand-700/70">Anchor text</div>
                <div className="mt-0.5 text-slate-700">{expandedOrder.anchorText || "-"}</div>
              </div>
            </div>

            <div className="space-y-6">
              <Section title="Vendor & deal">
                <EditField label="Deal type">
                  <SelectEditor
                    orderId={expandedOrder.orderId}
                    field="dealType"
                    value={expandedOrder.dealType}
                    options={DEAL_TYPE_OPTIONS}
                    onSaved={(v) => onSaved(expandedOrder.orderId, { dealType: v })}
                  />
                </EditField>
                <EditField label="Cost">
                  <NumberEditor
                    orderId={expandedOrder.orderId}
                    field="costPrice"
                    value={expandedOrder.costPrice}
                    prefix="$"
                    onSaved={(v) => onSaved(expandedOrder.orderId, { costPrice: v })}
                  />
                </EditField>
                <EditField label="Vendor">
                  <TextEditor
                    orderId={expandedOrder.orderId}
                    field="vendorName"
                    value={expandedOrder.vendorName}
                    placeholder="Vendor name"
                    onSaved={(v) => onSaved(expandedOrder.orderId, { vendorName: v })}
                  />
                </EditField>
                <EditField label="Vendor contact">
                  <TextEditor
                    orderId={expandedOrder.orderId}
                    field="vendorContact"
                    value={expandedOrder.vendorContact}
                    placeholder="Email / contact"
                    onSaved={(v) => onSaved(expandedOrder.orderId, { vendorContact: v })}
                  />
                </EditField>
              </Section>

              <Section title="Live link">
                <EditField label="Status">
                  <StatusEditor
                    orderId={expandedOrder.orderId}
                    value={expandedOrder.processingStatus}
                    options={statusOptions}
                    onSaved={(v, extra) => onSaved(expandedOrder.orderId, { processingStatus: v, ...extra })}
                  />
                </EditField>
                <EditField label="Live date">
                  <DateEditor
                    orderId={expandedOrder.orderId}
                    field="liveDate"
                    value={expandedOrder.liveDate}
                    onSaved={(v) => onSaved(expandedOrder.orderId, { liveDate: v })}
                  />
                </EditField>
                <EditField label="Live URL" wide>
                  <TextEditor
                    orderId={expandedOrder.orderId}
                    field="liveUrl"
                    value={expandedOrder.liveUrl}
                    placeholder="https://…"
                    onSaved={(v) => onSaved(expandedOrder.orderId, { liveUrl: v })}
                  />
                </EditField>
                <EditField label="Link status">
                  <LinkStatusEditor
                    orderId={expandedOrder.orderId}
                    value={expandedOrder.linkStatus}
                    onSaved={(status, extra) => onSaved(expandedOrder.orderId, { linkStatus: status, ...extra })}
                  />
                </EditField>
                <EditField label="Link check note">
                  <TextEditor
                    orderId={expandedOrder.orderId}
                    field="linkCheckNote"
                    value={expandedOrder.linkCheckNote}
                    placeholder="e.g. script mistake, confirmed live"
                    onSaved={(v) => onSaved(expandedOrder.orderId, { linkCheckNote: v })}
                  />
                </EditField>
              </Section>

              <Section title="Payments">
                <EditField label="Invoice from vendor">
                  <InvoiceEditor
                    orderId={expandedOrder.orderId}
                    field="invoiceFromVendor"
                    value={expandedOrder.invoiceFromVendor}
                    onSaved={(v) => onSaved(expandedOrder.orderId, { invoiceFromVendor: v })}
                  />
                </EditField>
                <EditField label="Payment to vendor">
                  <SelectEditor
                    orderId={expandedOrder.orderId}
                    field="paymentToVendor"
                    value={expandedOrder.paymentToVendor}
                    options={PAYMENT_TO_VENDOR_OPTIONS}
                    onSaved={(v) => onSaved(expandedOrder.orderId, { paymentToVendor: v })}
                  />
                </EditField>
              </Section>

              <Section title="Writing & notes">
                <EditField label="Writing">
                  <SelectEditor
                    orderId={expandedOrder.orderId}
                    field="writing"
                    value={expandedOrder.writing}
                    options={WRITING_OPTIONS}
                    onSaved={(v) => onSaved(expandedOrder.orderId, { writing: v })}
                  />
                </EditField>
                <EditField label="Notes" wide>
                  <TextEditor
                    orderId={expandedOrder.orderId}
                    field="processorNotes"
                    value={expandedOrder.processorNotes}
                    placeholder="Notes…"
                    onSaved={(v) => onSaved(expandedOrder.orderId, { processorNotes: v })}
                  />
                </EditField>
              </Section>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

function Muted() {
  return <span className="text-slate-300">—</span>;
}

/** A colored dot + plain text, instead of a solid-color badge block — calmer
 *  in a row that already carries a dozen other pieces of information. */
function Pill({
  value,
  dots,
  fallback,
}: {
  value: string;
  dots: Record<string, string>;
  fallback?: string;
}) {
  if (!value) {
    return fallback ? (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-400">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
        {fallback}
      </span>
    ) : (
      <Muted />
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-700">
      <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", dots[value] ?? "bg-slate-400")} />
      {value}
    </span>
  );
}

function LinkText({ url }: { url: string }) {
  if (!url) return <Muted />;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={url}
      className="block truncate text-brand-ink hover:underline"
    >
      {url}
    </a>
  );
}

/** Groups related fields in the side panel under a plain-text heading,
 *  instead of one long undifferentiated list of a dozen fields. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-slate-100 pt-5 first:border-t-0 first:pt-0">
      <h3 className="mb-3 text-sm font-semibold text-slate-800">{title}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function EditField({
  label,
  children,
  wide,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      {children}
    </div>
  );
}

function SortButton({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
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

function Th({
  children,
  align = "left",
  filter,
  sortKey,
  sort,
  onSort,
}: {
  children: string;
  align?: "left" | "right";
  filter?: ColumnFilterProps;
  sortKey?: SortKey;
  sort?: SortState | null;
  onSort?: (key: SortKey) => void;
}) {
  return (
    <th
      className={clsx(
        "whitespace-nowrap px-3 py-2 text-xs font-medium uppercase tracking-wide text-brand-700/80",
        align === "right" ? "text-right" : "text-left"
      )}
    >
      <span className="inline-flex items-center gap-1">
        {sortKey && onSort ? (
          <SortButton
            label={children}
            active={sort?.key === sortKey}
            dir={sort?.dir}
            onClick={() => onSort(sortKey)}
          />
        ) : (
          children
        )}
        {filter && <ColumnFilterButton {...filter} />}
      </span>
    </th>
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
    <span className="relative inline-block normal-case" onClick={(e) => e.stopPropagation()}>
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
          <div className="absolute left-0 z-20 mt-1 w-48 rounded-md border border-slate-200 bg-white p-2 font-normal normal-case text-slate-700 shadow-lg">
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
                <label key={opt} className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-xs hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={effectiveSelected.has(opt)}
                    onChange={() => toggle(opt)}
                  />
                  <span className="truncate">{opt}</span>
                </label>
              ))}
              {options.length === 0 && <div className="px-1 py-0.5 text-xs text-slate-400">No values</div>}
            </div>
          </div>
        </>
      )}
    </span>
  );
}
