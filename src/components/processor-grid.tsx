"use client";

import { useState } from "react";
import type { Order } from "@/lib/types";
import { AgeBadge } from "@/components/badge";
import { getOrderWarnings, isAdvanceRequested, isLate } from "@/lib/business-rules";
import clsx from "clsx";
import {
  StatusEditor,
  SelectEditor,
  TextEditor,
  NumberEditor,
  DateEditor,
  InvoiceEditor,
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
  | "paymentToVendor"
  | "writing";

export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

/**
 * Processor's "sheet view": every column the Processing sheet had, laid out
 * in the row itself and editable in place — no click-through drawer needed
 * to see or change vendor details, live link, payments, writing status, etc.
 * Column headers with a ▾ work like a Google Sheets filter: pick which
 * values of that column to show. Clicking a sortable header's label toggles
 * sort on that column. The header row and the Order ID column stay pinned
 * in place while scrolling, like a frozen header/column in Sheets.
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
            return (
              <tr key={o.orderId} className={rowTint === "bg-white" ? undefined : rowTint}>
                <td
                  className={clsx(
                    "sticky left-0 z-10 whitespace-nowrap px-3 py-2 font-medium text-slate-800",
                    rowTint
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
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
                <td className="min-w-[9rem] px-2 py-1.5">
                  <SelectEditor
                    orderId={o.orderId}
                    field="dealType"
                    value={o.dealType}
                    options={DEAL_TYPE_OPTIONS}
                    onSaved={(v) => onSaved(o.orderId, { dealType: v })}
                  />
                </td>
                <td className="min-w-[9rem] px-2 py-1.5">
                  <TextEditor
                    orderId={o.orderId}
                    field="vendorName"
                    value={o.vendorName}
                    placeholder="Vendor name"
                    onSaved={(v) => onSaved(o.orderId, { vendorName: v })}
                  />
                </td>
                <td className="min-w-[10rem] px-2 py-1.5">
                  <TextEditor
                    orderId={o.orderId}
                    field="vendorContact"
                    value={o.vendorContact}
                    placeholder="Email / contact"
                    onSaved={(v) => onSaved(o.orderId, { vendorContact: v })}
                  />
                </td>
                <td className="min-w-[6rem] px-2 py-1.5">
                  <NumberEditor
                    orderId={o.orderId}
                    field="costPrice"
                    value={o.costPrice}
                    prefix="$"
                    onSaved={(v) => onSaved(o.orderId, { costPrice: v })}
                  />
                </td>
                <td className="min-w-[11rem] px-2 py-1.5">
                  <StatusEditor
                    orderId={o.orderId}
                    value={o.processingStatus}
                    options={statusOptions}
                    onSaved={(v, extra) => onSaved(o.orderId, { processingStatus: v, ...extra })}
                  />
                </td>
                <td className="min-w-[11rem] px-2 py-1.5">
                  <TextEditor
                    orderId={o.orderId}
                    field="liveUrl"
                    value={o.liveUrl}
                    placeholder="https://…"
                    onSaved={(v) => onSaved(o.orderId, { liveUrl: v })}
                  />
                </td>
                <td className="min-w-[9rem] px-2 py-1.5">
                  <DateEditor
                    orderId={o.orderId}
                    field="liveDate"
                    value={o.liveDate}
                    onSaved={(v) => onSaved(o.orderId, { liveDate: v })}
                  />
                </td>
                <td className="min-w-[9rem] px-2 py-1.5">
                  <InvoiceEditor
                    orderId={o.orderId}
                    field="invoiceFromVendor"
                    value={o.invoiceFromVendor}
                    onSaved={(v) => onSaved(o.orderId, { invoiceFromVendor: v })}
                  />
                </td>
                <td className="min-w-[9rem] px-2 py-1.5">
                  <SelectEditor
                    orderId={o.orderId}
                    field="paymentToVendor"
                    value={o.paymentToVendor}
                    options={PAYMENT_TO_VENDOR_OPTIONS}
                    onSaved={(v) => onSaved(o.orderId, { paymentToVendor: v })}
                  />
                </td>
                <td className="min-w-[8rem] px-2 py-1.5">
                  <SelectEditor
                    orderId={o.orderId}
                    field="writing"
                    value={o.writing}
                    options={WRITING_OPTIONS}
                    onSaved={(v) => onSaved(o.orderId, { writing: v })}
                  />
                </td>
                <td className="min-w-[10rem] px-2 py-1.5">
                  <TextEditor
                    orderId={o.orderId}
                    field="processorNotes"
                    value={o.processorNotes}
                    placeholder="Notes…"
                    onSaved={(v) => onSaved(o.orderId, { processorNotes: v })}
                  />
                </td>
              </tr>
            );
          })}
          {orders.length === 0 && (
            <tr>
              <td colSpan={14} className="px-3 py-8 text-center text-slate-400">
                No orders match.
              </td>
            </tr>
          )}
        </tbody>
      </table>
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
    <button type="button" onClick={onClick} className="inline-flex items-center gap-0.5 hover:text-slate-700">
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
    <span className="relative inline-block normal-case">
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
