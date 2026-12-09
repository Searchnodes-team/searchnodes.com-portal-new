"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import type { Order, Role } from "@/lib/types";
import {
  formatAge,
  formatDisplayDate,
  isAdvanceRequested,
  isLate,
  isOrderFinished,
} from "@/lib/business-rules";
import { Badge, AgeBadge } from "@/components/badge";
import OrderDetailDrawer from "@/components/order-detail-drawer";

interface OrderTableProps {
  orders: Order[];
  role: Role;
  /** Show sell price / profit columns. Admin + accountant always; sales always (cost is separate). */
  showFinancials: boolean;
  /** Show the cost price column. Admin/accountant/processor/outreacher always; sales only if admin granted it to that person. */
  showCostPrice: boolean;
  /** Show the invoice column (to-client / from-vendor). Admin, accountant, sales. */
  showInvoice?: boolean;
}

export default function OrderTable({ orders, role, showFinancials, showCostPrice, showInvoice = false }: OrderTableProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [showFinished, setShowFinished] = useState(false);
  const [selected, setSelected] = useState<Order | null>(null);

  const statuses = useMemo(() => {
    const set = new Set(orders.map((o) => o.processingStatus));
    return ["All", ...Array.from(set)];
  }, [orders]);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const finished = isOrderFinished(o);
      if (finished && !showFinished) return false;
      if (statusFilter !== "All" && o.processingStatus !== statusFilter) return false;
      if (search) {
        const haystack = `${o.orderId} ${o.client} ${o.website} ${o.salesPerson} ${o.processor}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [orders, statusFilter, search, showFinished]);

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
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.map((o) => (
              <tr
                key={o.orderId}
                onClick={() => setSelected(o)}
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
                  <Badge>{o.processingStatus}</Badge>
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
                    1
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
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
