"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { Order, Role } from "@/lib/types";
import {
  formatDisplayDate,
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

interface OrderTableProps {
  orders: Order[];
  role: Role;
  /** Show sell price / profit columns. Admin + accountant always; sales always (cost is separate). */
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
  /** Adds a Processor filter dropdown to the toolbar, next to the status filter. */
  showProcessorFilter?: boolean;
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
  showProcessorFilter = false,
}: OrderTableProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [processorFilter, setProcessorFilter] = useState<string>("All");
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

  const statuses = useMemo(() => {
    const set = new Set(displayed.map((o) => o.processingStatus));
    return ["All", ...Array.from(set)];
  }, [displayed]);

  const statusOptions = useMemo(() => {
    const set = new Set([...DEFAULT_STATUS_OPTIONS, ...displayed.map((o) => o.processingStatus)]);
    return Array.from(set);
  }, [displayed]);

  const processors = useMemo(() => {
    const set = new Set(displayed.map((o) => o.processor).filter(Boolean));
    return ["All", ...Array.from(set).sort()];
  }, [displayed]);

  const filtered = useMemo(() => {
    return displayed.filter((o) => {
      const finished = isOrderFinished(o);
      if (finished && !showFinished) return false;
      if (statusFilter !== "All" && o.processingStatus !== statusFilter) return false;
      if (processorFilter !== "All" && o.processor !== processorFilter) return false;
      if (search) {
        const haystack = `${o.orderId} ${o.client} ${o.website} ${o.salesPerson} ${o.processor}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [displayed, statusFilter, processorFilter, search, showFinished]);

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
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {showProcessorFilter && (
          <select
            value={processorFilter}
            onChange={(e) => setProcessorFilter(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          >
            {processors.map((p) => (
              <option key={p} value={p}>
                {p === "All" ? "All processors" : p}
              </option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={showFinished}
            onChange={(e) => setShowFinished(e.target.checked)}
          />
          Show finished
        </label>
        <span className="ml-auto text-sm text-slate-400">{filtered.length} orders</span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Order ID</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Age</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Client</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Website</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Sales</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Processor</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Status</th>
              {showFinancials && (
                <th className="px-3 py-2 text-right font-medium text-slate-500">Sell</th>
              )}
              {showCostPrice && (
                <th className="px-3 py-2 text-right font-medium text-slate-500">Cost</th>
              )}
              {showFinancials && (
                <th className="px-3 py-2 text-right font-medium text-slate-500">Profit</th>
              )}
              {showInvoice && (
                <th className="px-3 py-2 text-left font-medium text-slate-500">Invoice</th>
              )}
              <th className="px-3 py-2 text-left font-medium text-slate-500">Live date</th>
              {showLiveLinkColumns && (
                <>
                  <th className="px-3 py-2 text-left font-medium text-slate-500">Target URL</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-500">Anchor text</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-500">Live URL</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-500">Link status</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.map((o) => (
              <tr
                key={o.orderId}
                onClick={() => setSelectedId(o.orderId)}
                className={clsx(
                  "cursor-pointer hover:bg-slate-50",
                  isAdvanceRequested(o) && "bg-orange-50"
                )}
              >
                <td className="px-3 py-2 font-medium text-slate-800">{o.orderId}</td>
                <td className="px-3 py-2">
                  <AgeBadge days={o.ageDays} late={isLate(o)} />
                </td>
                <td className="px-3 py-2 text-slate-700">{o.client}</td>
                <td className="px-3 py-2 text-slate-700">{o.website}</td>
                <td className="px-3 py-2 text-slate-700">{o.salesPerson}</td>
                <td className="px-3 py-2 text-slate-700">{o.processor}</td>
                <td className="px-3 py-2">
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
                  <td className="px-3 py-2 text-right text-slate-700">${o.sellPrice}</td>
                )}
                {showCostPrice && (
                  <td className="px-3 py-2 text-right text-slate-700">${o.costPrice}</td>
                )}
                {showFinancials && (
                  <td className="px-3 py-2 text-right font-medium text-slate-800">${o.profit}</td>
                )}
                {showInvoice && (
                  <td className="px-3 py-2 text-slate-500">{o.invoiceToClient || "-"}</td>
                )}
                <td className="px-3 py-2 text-slate-500">{formatDisplayDate(o.liveDate)}</td>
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
                    <td className="px-3 py-2">
                      <Badge>{o.linkStatus || "Not checked"}</Badge>
                    </td>
                  </>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={
                    7 +
                    (showFinancials ? 2 : 0) +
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
