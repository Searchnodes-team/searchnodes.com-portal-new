"use client";

import { Fragment, useState, type ReactNode } from "react";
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

const STATUS_TONE: Record<string, string> = {
  "Not started": "bg-slate-100 text-slate-600",
  "Writing article": "bg-sky-100 text-sky-700",
  "In progress": "bg-sky-100 text-sky-700",
  "Waiting for advance payment": "bg-amber-100 text-amber-700",
  "Waiting for new deal": "bg-amber-100 text-amber-700",
  Live: "bg-emerald-100 text-emerald-700",
  "Request rejected": "bg-rose-100 text-rose-700",
};
const PAYMENT_TONE: Record<string, string> = {
  Pending: "bg-slate-100 text-slate-600",
  "Advance requested": "bg-amber-100 text-amber-700",
  Done: "bg-emerald-100 text-emerald-700",
};
const WRITING_TONE: Record<string, string> = {
  "Not started": "bg-slate-100 text-slate-600",
  "In progress": "bg-sky-100 text-sky-700",
  Done: "bg-emerald-100 text-emerald-700",
};
const LINK_STATUS_TONE: Record<string, string> = {
  OK: "bg-emerald-100 text-emerald-700",
  REMOVED: "bg-rose-100 text-rose-700",
  CHANGED: "bg-amber-100 text-amber-700",
  "PAGE DOWN": "bg-rose-100 text-rose-700",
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

  function toggleExpanded(orderId: string) {
    setExpandedId((prev) => (prev === orderId ? null : orderId));
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="sticky top-0 z-20 bg-slate-50">
          <tr>
            <th className="sticky left-0 z-30 whitespace-nowrap bg-slate-50 px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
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
              <Fragment key={o.orderId}>
                <tr
                  onClick={() => toggleExpanded(o.orderId)}
                  className={clsx(
                    "cursor-pointer",
                    rowTint === "bg-white" ? "hover:bg-slate-50" : rowTint,
                    expanded && "bg-indigo-50/50"
                  )}
                >
                  <td
                    className={clsx(
                      "sticky left-0 z-10 whitespace-nowrap px-3 py-2 font-medium text-slate-800",
                      expanded ? "bg-indigo-50" : rowTint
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
                    <Pill value={o.processingStatus} tones={STATUS_TONE} />
                  </td>
                  <td className="max-w-[11rem] px-3 py-2">
                    <LinkText url={o.liveUrl} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDisplayDate(o.liveDate)}</td>
                  <td className="px-3 py-2">
                    <Pill value={o.linkStatus} tones={LINK_STATUS_TONE} fallback="Not checked" />
                    <div className="mt-0.5 whitespace-nowrap text-[11px] text-slate-400">
                      {o.lastLinkCheck ? formatDisplayDate(o.lastLinkCheck) : "never checked"}
                    </div>
                  </td>
                  <td className="max-w-[8rem] truncate px-3 py-2 text-slate-700" title={o.invoiceFromVendor}>
                    {o.invoiceFromVendor || <Muted />}
                  </td>
                  <td className="px-3 py-2">
                    <Pill value={o.paymentToVendor} tones={PAYMENT_TONE} />
                  </td>
                  <td className="px-3 py-2">
                    <Pill value={o.writing} tones={WRITING_TONE} />
                  </td>
                  <td className="max-w-[10rem] truncate px-3 py-2 text-slate-600" title={o.processorNotes}>
                    {o.processorNotes || <Muted />}
                  </td>
                </tr>
                {expanded && (
                  <tr className="bg-indigo-50/30">
                    <td colSpan={TOTAL_COLS} className="px-4 py-4">
                      <div
                        className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-slate-800">
                            Editing {o.orderId} — {o.website}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setExpandedId(null)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            ✕ Close
                          </button>
                        </div>

                        <div className="mb-4 grid grid-cols-1 gap-3 rounded-md bg-slate-50 p-3 text-sm sm:grid-cols-2">
                          <div>
                            <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                              Target URL
                            </div>
                            <div className="mt-0.5 break-all text-slate-700">{o.targetUrl || "-"}</div>
                          </div>
                          <div>
                            <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                              Anchor text
                            </div>
                            <div className="mt-0.5 text-slate-700">{o.anchorText || "-"}</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                          <EditField label="Deal type">
                            <SelectEditor
                              orderId={o.orderId}
                              field="dealType"
                              value={o.dealType}
                              options={DEAL_TYPE_OPTIONS}
                              onSaved={(v) => onSaved(o.orderId, { dealType: v })}
                            />
                          </EditField>
                          <EditField label="Vendor">
                            <TextEditor
                              orderId={o.orderId}
                              field="vendorName"
                              value={o.vendorName}
                              placeholder="Vendor name"
                              onSaved={(v) => onSaved(o.orderId, { vendorName: v })}
                            />
                          </EditField>
                          <EditField label="Vendor contact">
                            <TextEditor
                              orderId={o.orderId}
                              field="vendorContact"
                              value={o.vendorContact}
                              placeholder="Email / contact"
                              onSaved={(v) => onSaved(o.orderId, { vendorContact: v })}
                            />
                          </EditField>
                          <EditField label="Cost">
                            <NumberEditor
                              orderId={o.orderId}
                              field="costPrice"
                              value={o.costPrice}
                              prefix="$"
                              onSaved={(v) => onSaved(o.orderId, { costPrice: v })}
                            />
                          </EditField>
                          <EditField label="Status">
                            <StatusEditor
                              orderId={o.orderId}
                              value={o.processingStatus}
                              options={statusOptions}
                              onSaved={(v, extra) => onSaved(o.orderId, { processingStatus: v, ...extra })}
                            />
                          </EditField>
                          <EditField label="Live URL">
                            <TextEditor
                              orderId={o.orderId}
                              field="liveUrl"
                              value={o.liveUrl}
                              placeholder="https://…"
                              onSaved={(v) => onSaved(o.orderId, { liveUrl: v })}
                            />
                          </EditField>
                          <EditField label="Live date">
                            <DateEditor
                              orderId={o.orderId}
                              field="liveDate"
                              value={o.liveDate}
                              onSaved={(v) => onSaved(o.orderId, { liveDate: v })}
                            />
                          </EditField>
                          <EditField label="Link status">
                            <LinkStatusEditor
                              orderId={o.orderId}
                              value={o.linkStatus}
                              onSaved={(status, extra) => onSaved(o.orderId, { linkStatus: status, ...extra })}
                            />
                          </EditField>
                          <EditField label="Link check note">
                            <TextEditor
                              orderId={o.orderId}
                              field="linkCheckNote"
                              value={o.linkCheckNote}
                              placeholder="e.g. script mistake, confirmed live"
                              onSaved={(v) => onSaved(o.orderId, { linkCheckNote: v })}
                            />
                          </EditField>
                          <EditField label="Invoice from vendor">
                            <InvoiceEditor
                              orderId={o.orderId}
                              field="invoiceFromVendor"
                              value={o.invoiceFromVendor}
                              onSaved={(v) => onSaved(o.orderId, { invoiceFromVendor: v })}
                            />
                          </EditField>
                          <EditField label="Payment to vendor">
                            <SelectEditor
                              orderId={o.orderId}
                              field="paymentToVendor"
                              value={o.paymentToVendor}
                              options={PAYMENT_TO_VENDOR_OPTIONS}
                              onSaved={(v) => onSaved(o.orderId, { paymentToVendor: v })}
                            />
                          </EditField>
                          <EditField label="Writing">
                            <SelectEditor
                              orderId={o.orderId}
                              field="writing"
                              value={o.writing}
                              options={WRITING_OPTIONS}
                              onSaved={(v) => onSaved(o.orderId, { writing: v })}
                            />
                          </EditField>
                          <EditField label="Notes" wide>
                            <TextEditor
                              orderId={o.orderId}
                              field="processorNotes"
                              value={o.processorNotes}
                              placeholder="Notes…"
                              onSaved={(v) => onSaved(o.orderId, { processorNotes: v })}
                            />
                          </EditField>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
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
  );
}

function Muted() {
  return <span className="text-slate-300">—</span>;
}

function Pill({
  value,
  tones,
  fallback,
}: {
  value: string;
  tones: Record<string, string>;
  fallback?: string;
}) {
  if (!value) {
    return fallback ? (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
        {fallback}
      </span>
    ) : (
      <Muted />
    );
  }
  return (
    <span
      className={clsx(
        "whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
        tones[value] ?? "bg-slate-100 text-slate-600"
      )}
    >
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
    <div className={wide ? "sm:col-span-2 lg:col-span-4" : undefined}>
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
        "whitespace-nowrap px-3 py-2 text-xs font-medium uppercase tracking-wide text-slate-500",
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
