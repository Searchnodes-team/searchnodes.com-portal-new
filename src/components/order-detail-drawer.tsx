"use client";

import type { ReactNode } from "react";
import type { Order } from "@/lib/types";
import { Badge } from "@/components/badge";
import { formatDisplayDate } from "@/lib/business-rules";

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{value || "-"}</dd>
    </div>
  );
}

export default function OrderDetailDrawer({
  order,
  showFinancials,
  showCostPrice,
  showInvoice = false,
  onClose,
}: {
  order: Order;
  showFinancials: boolean;
  showCostPrice: boolean;
  showInvoice?: boolean;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div
        className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{order.orderId}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            ✕
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-4">
          <Field label="Order date" value={formatDisplayDate(order.orderDate)} />
          <Field label="Status" value={<Badge>{order.processingStatus}</Badge>} />
          <Field label="Client" value={order.client} />
          <Field label="Website" value={order.website} />
          <Field label="Sales person" value={order.salesPerson} />
          <Field label="Processor" value={order.processor} />
          <Field label="Link type" value={order.linkType} />
          <Field label="Deal type" value={order.dealType} />
          <Field label="Target URL" value={order.targetUrl} />
          <Field label="Anchor text" value={order.anchorText} />
          {showFinancials && <Field label="Sell price" value={`$${order.sellPrice}`} />}
          {showCostPrice && <Field label="Cost price" value={`$${order.costPrice}`} />}
          {showFinancials && <Field label="Profit" value={`$${order.profit}`} />}
          <Field label="Vendor" value={order.vendorName} />
          <Field label="Vendor contact" value={order.vendorContact} />
          <Field label="Live URL" value={order.liveUrl} />
          <Field label="Live date" value={formatDisplayDate(order.liveDate)} />
          <Field label="Sales status" value={<Badge>{order.salesStatus}</Badge>} />
          <Field label="Payment from client" value={<Badge>{order.paymentFromClient}</Badge>} />
          <Field label="Payment to vendor" value={<Badge>{order.paymentToVendor}</Badge>} />
          {showInvoice && <Field label="Invoice to client" value={order.invoiceToClient} />}
          {showInvoice && <Field label="Invoice from vendor" value={order.invoiceFromVendor} />}
          <Field label="Link status" value={order.linkStatus} />
          <Field label="Last link check" value={formatDisplayDate(order.lastLinkCheck)} />
        </dl>

        <div className="mt-6 space-y-3">
          {order.processorNotes && (
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Processor notes
              </div>
              <p className="mt-0.5 text-sm text-slate-700">{order.processorNotes}</p>
            </div>
          )}
          {order.salesNotes && (
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Sales notes
              </div>
              <p className="mt-0.5 text-sm text-slate-700">{order.salesNotes}</p>
            </div>
          )}
          {order.clientArticleDetails && (
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Client article / details
              </div>
              <p className="mt-0.5 text-sm text-slate-700">{order.clientArticleDetails}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
