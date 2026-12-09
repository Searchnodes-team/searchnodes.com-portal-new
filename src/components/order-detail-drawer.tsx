"use client";

import { useState, useTransition, type ReactNode } from "react";
import clsx from "clsx";
import type { Order } from "@/lib/types";
import { Badge } from "@/components/badge";
import { formatDisplayDate } from "@/lib/business-rules";
import {
  updateOrderStatusAction,
  updateInvoiceAction,
  updateProcessorFieldAction,
  type EditableOrderField,
} from "@/lib/order-actions";

export const DEAL_TYPE_OPTIONS = ["Direct deal", "Via vendor", "Linkvista"];
export const PAYMENT_TO_VENDOR_OPTIONS = ["Pending", "Advance requested", "Done"];
export const WRITING_OPTIONS = ["Not started", "In progress", "Done"];

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{value || "-"}</dd>
    </div>
  );
}

function EditableDt({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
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
  canEditProcessorFields = false,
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
  /** Admin, or a processor on the Processor dashboard: vendor details, cost price,
   *  vendor payment, live link, writing status, processor notes. */
  canEditProcessorFields?: boolean;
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
          <EditableDt label="Status">
            {canEditStatus ? (
              <StatusEditor
                orderId={order.orderId}
                value={order.processingStatus}
                options={statusOptions}
                onSaved={(status, extra) => onSaved?.({ processingStatus: status, ...extra })}
              />
            ) : (
              <Badge>{order.processingStatus}</Badge>
            )}
          </EditableDt>
          <Field label="Client" value={order.client} />
          <Field label="Website" value={order.website} />
          <Field label="Sales person" value={order.salesPerson} />
          <Field label="Processor" value={order.processor} />
          <Field label="Link type" value={order.linkType} />
          <EditableDt label="Deal type">
            {canEditProcessorFields ? (
              <SelectEditor
                orderId={order.orderId}
                field="dealType"
                value={order.dealType}
                options={DEAL_TYPE_OPTIONS}
                onSaved={(v) => onSaved?.({ dealType: v })}
              />
            ) : (
              order.dealType || "-"
            )}
          </EditableDt>
          <Field label="Target URL" value={order.targetUrl} />
          <Field label="Anchor text" value={order.anchorText} />
          {showFinancials && <Field label="Sell price" value={`$${order.sellPrice}`} />}
          {showCostPrice && (
            <EditableDt label="Cost price">
              {canEditProcessorFields ? (
                <NumberEditor
                  orderId={order.orderId}
                  field="costPrice"
                  value={order.costPrice}
                  prefix="$"
                  onSaved={(v) => onSaved?.({ costPrice: v })}
                />
              ) : (
                `$${order.costPrice}`
              )}
            </EditableDt>
          )}
          {showFinancials && <Field label="Profit" value={`$${order.profit}`} />}
          <EditableDt label="Vendor">
            {canEditProcessorFields ? (
              <TextEditor
                orderId={order.orderId}
                field="vendorName"
                value={order.vendorName}
                placeholder="Vendor name"
                onSaved={(v) => onSaved?.({ vendorName: v })}
              />
            ) : (
              order.vendorName || "-"
            )}
          </EditableDt>
          <EditableDt label="Vendor contact">
            {canEditProcessorFields ? (
              <TextEditor
                orderId={order.orderId}
                field="vendorContact"
                value={order.vendorContact}
                placeholder="Email or contact"
                onSaved={(v) => onSaved?.({ vendorContact: v })}
              />
            ) : (
              order.vendorContact || "-"
            )}
          </EditableDt>
          <EditableDt label="Live URL">
            {canEditProcessorFields ? (
              <TextEditor
                orderId={order.orderId}
                field="liveUrl"
                value={order.liveUrl}
                placeholder="https://…"
                onSaved={(v) => onSaved?.({ liveUrl: v })}
              />
            ) : (
              order.liveUrl || "-"
            )}
          </EditableDt>
          <EditableDt label="Live date">
            {canEditProcessorFields ? (
              <DateEditor
                orderId={order.orderId}
                field="liveDate"
                value={order.liveDate}
                onSaved={(v) => onSaved?.({ liveDate: v })}
              />
            ) : (
              formatDisplayDate(order.liveDate)
            )}
          </EditableDt>
          <Field label="Sales status" value={<Badge>{order.salesStatus}</Badge>} />
          <Field label="Payment from client" value={<Badge>{order.paymentFromClient}</Badge>} />
          <EditableDt label="Payment to vendor">
            {canEditProcessorFields ? (
              <SelectEditor
                orderId={order.orderId}
                field="paymentToVendor"
                value={order.paymentToVendor}
                options={PAYMENT_TO_VENDOR_OPTIONS}
                onSaved={(v) => onSaved?.({ paymentToVendor: v })}
              />
            ) : (
              <Badge>{order.paymentToVendor}</Badge>
            )}
          </EditableDt>
          {showInvoice && (
            <EditableDt label="Invoice to client">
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
            </EditableDt>
          )}
          <EditableDt label="Invoice from vendor">
            {canEditInvoice || canEditProcessorFields ? (
              <InvoiceEditor
                orderId={order.orderId}
                field="invoiceFromVendor"
                value={order.invoiceFromVendor}
                onSaved={(v) => onSaved?.({ invoiceFromVendor: v })}
              />
            ) : (
              order.invoiceFromVendor || "-"
            )}
          </EditableDt>
          <EditableDt label="Writing">
            {canEditProcessorFields ? (
              <SelectEditor
                orderId={order.orderId}
                field="writing"
                value={order.writing}
                options={WRITING_OPTIONS}
                onSaved={(v) => onSaved?.({ writing: v })}
              />
            ) : (
              order.writing || "-"
            )}
          </EditableDt>
          <Field label="Link status" value={order.linkStatus} />
          <Field label="Last link check" value={formatDisplayDate(order.lastLinkCheck)} />
        </dl>

        <div className="mt-6 space-y-3">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Processor notes
            </div>
            {canEditProcessorFields ? (
              <TextAreaEditor
                orderId={order.orderId}
                field="processorNotes"
                value={order.processorNotes}
                placeholder="Notes for this order…"
                onSaved={(v) => onSaved?.({ processorNotes: v })}
              />
            ) : (
              order.processorNotes && (
                <p className="mt-0.5 text-sm text-slate-700">{order.processorNotes}</p>
              )
            )}
          </div>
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

function SaveStatus({ pending, error }: { pending: boolean; error: string | null }) {
  if (error) return <div className="mt-1 text-xs text-red-600">{error}</div>;
  if (pending) return <div className="mt-1 text-xs text-slate-400">Saving…</div>;
  return null;
}

export function StatusEditor({
  orderId,
  value,
  options,
  onSaved,
}: {
  orderId: string;
  value: string;
  options: string[];
  onSaved: (status: string, extra?: Partial<Order>) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(next: string) {
    setError(null);
    startTransition(async () => {
      const res = await updateOrderStatusAction(orderId, next);
      if (res.ok) onSaved(next, res.extra as Partial<Order> | undefined);
      else setError(res.error ?? "Could not save.");
    });
  }

  return (
    <div>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => handleChange(e.target.value)}
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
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

export function InvoiceEditor({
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
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
      />
      {savedTick && <div className="mt-1 text-xs text-emerald-600">Saved</div>}
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
    </div>
  );
}

export type ProcessorField = Exclude<
  EditableOrderField,
  "processingStatus" | "invoiceToClient" | "invoiceFromVendor"
>;

export function TextEditor({
  orderId,
  field,
  value,
  placeholder,
  onSaved,
}: {
  orderId: string;
  field: ProcessorField;
  value: string;
  placeholder?: string;
  onSaved: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (draft === value) return;
    setError(null);
    startTransition(async () => {
      const res = await updateProcessorFieldAction(orderId, field, draft);
      if (res.ok) onSaved(draft);
      else setError(res.error ?? "Could not save.");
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
        placeholder={placeholder}
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
      />
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}

export function TextAreaEditor({
  orderId,
  field,
  value,
  placeholder,
  onSaved,
}: {
  orderId: string;
  field: ProcessorField;
  value: string;
  placeholder?: string;
  onSaved: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (draft === value) return;
    setError(null);
    startTransition(async () => {
      const res = await updateProcessorFieldAction(orderId, field, draft);
      if (res.ok) onSaved(draft);
      else setError(res.error ?? "Could not save.");
    });
  }

  return (
    <div className="mt-0.5">
      <textarea
        value={draft}
        disabled={pending}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        placeholder={placeholder}
        rows={3}
        className={clsx(
          "w-full rounded-md border border-slate-300 px-2 py-1 text-sm",
          pending && "opacity-60"
        )}
      />
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}

export function NumberEditor({
  orderId,
  field,
  value,
  prefix,
  onSaved,
}: {
  orderId: string;
  field: ProcessorField;
  value: number;
  prefix?: string;
  onSaved: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save() {
    const num = Number(draft);
    if (isNaN(num) || num === value) return;
    setError(null);
    startTransition(async () => {
      const res = await updateProcessorFieldAction(orderId, field, num);
      if (res.ok) onSaved(num);
      else setError(res.error ?? "Could not save.");
    });
  }

  return (
    <div className="flex items-center gap-1">
      {prefix && <span className="text-sm text-slate-500">{prefix}</span>}
      <input
        type="number"
        value={draft}
        disabled={pending}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
      />
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}

export function DateEditor({
  orderId,
  field,
  value,
  onSaved,
}: {
  orderId: string;
  field: ProcessorField;
  value: string | null;
  onSaved: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save(next: string) {
    setDraft(next);
    if (next === (value ?? "")) return;
    setError(null);
    startTransition(async () => {
      const res = await updateProcessorFieldAction(orderId, field, next);
      if (res.ok) onSaved(next);
      else setError(res.error ?? "Could not save.");
    });
  }

  return (
    <div>
      <input
        type="date"
        value={draft}
        disabled={pending}
        onChange={(e) => save(e.target.value)}
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
      />
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}

export function SelectEditor({
  orderId,
  field,
  value,
  options,
  onSaved,
}: {
  orderId: string;
  field: ProcessorField;
  value: string;
  options: string[];
  onSaved: (value: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(next: string) {
    setError(null);
    startTransition(async () => {
      const res = await updateProcessorFieldAction(orderId, field, next);
      if (res.ok) onSaved(next);
      else setError(res.error ?? "Could not save.");
    });
  }

  return (
    <div>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => handleChange(e.target.value)}
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
      >
        {!options.includes(value) && <option value={value}>{value || "-"}</option>}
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
