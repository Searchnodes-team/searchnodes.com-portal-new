"use client";

import { useState, useTransition, type ReactNode } from "react";
import clsx from "clsx";
import type { Order } from "@/lib/types";
import { Badge } from "@/components/badge";
import { formatDisplayDate } from "@/lib/business-rules";
import { updateOrderStatusAction, updateInvoiceAction } from "@/lib/order-actions";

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
  canEditStatus = false,
  canEditInvoice = false,
  statusOptions = [],
  onSaved,
  onClose,
}: {
  order: Order;
  showFinancials: boolean;
  showCostPrice: boolean;
  showInvoice?: boolean;
  canEditStatus?: boolean;
  canEditInvoice?: boolean;
  statusOptions?: string[];
  onSaved?: (patch: Partial<Order>) => void;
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
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Status</dt>
            <dd className="mt-0.5 text-sm text-slate-800">
              {canEditStatus ? (
                <StatusEditor
                  orderId={order.orderId}
                  value={order.processingStatus}
                  options={statusOptions}
                  onSaved={(status) => onSaved?.({ processingStatus: status })}
                />
              ) : (
                <Badge>{order.processingStatus}</Badge>
              )}
            </dd>
          </div>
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
          {showInvoice && (
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Invoice to client
              </dt>
              <dd className="mt-0.5 text-sm text-slate-800">
                {canEditInvoice ? (
                  <InvoiceEditor
                    orderId={order.orderId}
                    field="invoiceToClient"
                    value={order.invoiceToClient}
                    onSaved={(v) => onSaved?.({ invoiceToClient: v })}
                  />
                ) : (
                  order.invoiceToClient || "-"
                )}
              </dd>
            </div>
          )}
          {showInvoice && (
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Invoice from vendor
              </dt>
              <dd className="mt-0.5 text-sm text-slate-800">
                {canEditInvoice ? (
                  <InvoiceEditor
                    orderId={order.orderId}
                    field="invoiceFromVendor"
                    value={order.invoiceFromVendor}
                    onSaved={(v) => onSaved?.({ invoiceFromVendor: v })}
                  />
                ) : (
                  order.invoiceFromVendor || "-"
                )}
              </dd>
            </div>
          )}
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

function StatusEditor({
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
    <div>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => handleChange(e.target.value)}
        className={clsx(
          "w-full rounded-md border border-slate-300 px-2 py-1 text-sm",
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

function InvoiceEditor({
  orderId,
  field,
  value,
  onSaved,
}: {
  orderId: string;
  field: "invoiceToClient" | "invoiceFromVendor";
  value: string;
  onSaved: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [savedTick, setSavedTick] = useState(false);

  function save() {
    if (draft === value) return;
    setError(null);
    startTransition(async () => {
      const res = await updateInvoiceAction(orderId, field, draft);
      if (res.ok) {
        onSaved(draft);
        setSavedTick(true);
        setTimeout(() => setSavedTick(false), 1500);
      } else {
        setError(res.error ?? "Could not save.");
      }
    });
  }

  return (
    <div>
      <input
        value={draft}
        disabled={pending}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        placeholder="Invoice #"
        className={clsx(
          "w-full rounded-md border border-slate-300 px-2 py-1 text-sm",
          pending && "opacity-60"
        )}
      />
      {savedTick && <div className="mt-1 text-xs text-emerald-600">Saved</div>}
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
    </div>
  );
}
