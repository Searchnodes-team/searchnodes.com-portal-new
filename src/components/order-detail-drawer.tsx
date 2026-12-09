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
  updateLinkStatusAction,
  updatePaymentFromClientAction,
  deleteOrderAction,
  type EditableOrderField,
} from "@/lib/order-actions";

export const DEAL_TYPE_OPTIONS = ["Direct deal", "Via vendor", "Linkvista"];
export const PAYMENT_TO_VENDOR_OPTIONS = ["Pending", "Advance requested", "Done"];
export const PAYMENT_FROM_CLIENT_OPTIONS = ["Pending", "Advance requested", "Done"];
export const WRITING_OPTIONS = ["Not started", "In progress", "Done"];
export const LINK_STATUS_OPTIONS = ["OK", "REMOVED", "CHANGED", "PAGE DOWN"];
export const LINK_TYPE_OPTIONS = ["Guest post", "Niche edit"];

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{value || "-"}</dd>
    </div>
  );
}

/** Invoice values are sometimes a link (to a PDF, a Google Doc, a receipt)
 *  and sometimes just a number/reference — only the former renders as a
 *  clickable link. */
function InvoiceDisplay({ value }: { value: string }) {
  if (!value) return <>-</>;
  if (/^https?:\/\//i.test(value.trim())) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noreferrer"
        className="break-all text-brand-600 hover:underline"
      >
        {value}
      </a>
    );
  }
  return <>{value}</>;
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
  canEditSalesFields = false,
  canEditPaymentStatus = false,
  canDelete = false,
  statusOptions = [],
  onSaved,
  onDeleted,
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
  /** Admin, or a sales person on their own order: client, website, deal type,
   *  target URL, anchor text, article/details, sell price. */
  canEditSalesFields?: boolean;
  /** Admin, accountant, or a sales person on their own order: payment from
   *  client and the date it was paid. */
  canEditPaymentStatus?: boolean;
  /** Admin (any order), or a sales person (their own order): delete it outright. */
  canDelete?: boolean;
  statusOptions?: string[];
  onSaved?: (patch: Partial<Order>) => void;
  onDeleted?: () => void;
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
          <div className="flex items-center gap-3">
            {canDelete && <DeleteOrderButton orderId={order.orderId} onDeleted={onDeleted} />}
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
              ✕
            </button>
          </div>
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
          <EditableDt label="Client">
            {canEditSalesFields ? (
              <TextEditor
                orderId={order.orderId}
                field="client"
                value={order.client}
                placeholder="Client name"
                onSaved={(v) => onSaved?.({ client: v })}
              />
            ) : (
              order.client || "-"
            )}
          </EditableDt>
          <EditableDt label="Website">
            {canEditSalesFields ? (
              <TextEditor
                orderId={order.orderId}
                field="website"
                value={order.website}
                placeholder="Publishing site"
                onSaved={(v) => onSaved?.({ website: v })}
              />
            ) : (
              order.website || "-"
            )}
          </EditableDt>
          <Field label="Sales person" value={order.salesPerson} />
          <Field label="Processor" value={order.processor} />
          <EditableDt label="Link type">
            {canEditSalesFields ? (
              <SelectEditor
                orderId={order.orderId}
                field="linkType"
                value={order.linkType}
                options={LINK_TYPE_OPTIONS}
                onSaved={(v) => onSaved?.({ linkType: v })}
              />
            ) : (
              order.linkType || "-"
            )}
          </EditableDt>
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
          <EditableDt label="Target URL">
            {canEditSalesFields ? (
              <TextEditor
                orderId={order.orderId}
                field="targetUrl"
                value={order.targetUrl}
                placeholder="https://…"
                onSaved={(v) => onSaved?.({ targetUrl: v })}
              />
            ) : (
              order.targetUrl || "-"
            )}
          </EditableDt>
          <EditableDt label="Anchor text">
            {canEditSalesFields ? (
              <TextEditor
                orderId={order.orderId}
                field="anchorText"
                value={order.anchorText}
                placeholder="Anchor text"
                onSaved={(v) => onSaved?.({ anchorText: v })}
              />
            ) : (
              order.anchorText || "-"
            )}
          </EditableDt>
          {showFinancials && (
            <EditableDt label="Sell price">
              {canEditSalesFields ? (
                <NumberEditor
                  orderId={order.orderId}
                  field="sellPrice"
                  value={order.sellPrice}
                  prefix="$"
                  onSaved={(v) => onSaved?.({ sellPrice: v })}
                />
              ) : (
                `$${order.sellPrice}`
              )}
            </EditableDt>
          )}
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
          <EditableDt label="Payment from client">
            {canEditPaymentStatus ? (
              <PaymentFromClientEditor
                orderId={order.orderId}
                value={order.paymentFromClient}
                onSaved={(status, extra) => onSaved?.({ paymentFromClient: status, ...extra })}
              />
            ) : (
              <Badge>{order.paymentFromClient}</Badge>
            )}
          </EditableDt>
          <EditableDt label="Client paid date">
            {canEditPaymentStatus ? (
              <DateEditor
                orderId={order.orderId}
                field="clientPaidDate"
                value={order.clientPaidDate}
                onSaved={(v) => onSaved?.({ clientPaidDate: v })}
              />
            ) : (
              formatDisplayDate(order.clientPaidDate)
            )}
          </EditableDt>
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
                <InvoiceDisplay value={order.invoiceToClient} />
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
              <InvoiceDisplay value={order.invoiceFromVendor} />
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
          <EditableDt label="Link status">
            {canEditProcessorFields ? (
              <LinkStatusEditor
                orderId={order.orderId}
                value={order.linkStatus}
                onSaved={(status, extra) => onSaved?.({ linkStatus: status, ...extra })}
              />
            ) : (
              order.linkStatus || "Not checked yet"
            )}
          </EditableDt>
          <Field label="Last link check" value={formatDisplayDate(order.lastLinkCheck)} />
          <EditableDt label="Link check note">
            {canEditProcessorFields ? (
              <TextEditor
                orderId={order.orderId}
                field="linkCheckNote"
                value={order.linkCheckNote}
                placeholder="e.g. script mistake, confirmed live manually"
                onSaved={(v) => onSaved?.({ linkCheckNote: v })}
              />
            ) : (
              order.linkCheckNote || "-"
            )}
          </EditableDt>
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
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Details (sales notes)
            </div>
            {canEditSalesFields ? (
              <TextAreaEditor
                orderId={order.orderId}
                field="salesNotes"
                value={order.salesNotes}
                placeholder="Paste the whole request here…"
                onSaved={(v) => onSaved?.({ salesNotes: v })}
              />
            ) : (
              order.salesNotes && <p className="mt-0.5 text-sm text-slate-700">{order.salesNotes}</p>
            )}
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {order.linkType === "Niche edit" ? "Source page" : "Client article (Google Doc link)"}
            </div>
            {canEditSalesFields ? (
              <TextEditor
                orderId={order.orderId}
                field="clientArticleDetails"
                value={order.clientArticleDetails}
                placeholder={
                  order.linkType === "Niche edit"
                    ? "https://vendor-site.com/existing-page"
                    : "https://docs.google.com/document/…"
                }
                onSaved={(v) => onSaved?.({ clientArticleDetails: v })}
              />
            ) : (
              order.clientArticleDetails && (
                <p className="mt-0.5 break-all text-sm text-slate-700">{order.clientArticleDetails}</p>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Floats below the field instead of taking up layout space, so one row's error
// or "Saving…" state never pushes its neighbors out of line in the grid view.
// The wrapping element of every editor below must be `relative` for this to anchor correctly.
function FieldNote({
  tone,
  children,
}: {
  tone: "pending" | "error" | "success";
  children: ReactNode;
}) {
  return (
    <div
      className={clsx(
        "pointer-events-none absolute left-0 top-full z-30 mt-1 whitespace-nowrap rounded px-1.5 py-0.5 text-xs shadow-sm ring-1",
        tone === "error" && "bg-red-50 text-red-600 ring-red-100",
        tone === "success" && "bg-emerald-50 text-emerald-600 ring-emerald-100",
        tone === "pending" && "bg-white text-slate-400 ring-slate-200"
      )}
    >
      {children}
    </div>
  );
}

function SaveStatus({ pending, error }: { pending: boolean; error: string | null }) {
  if (error) return <FieldNote tone="error">{error}</FieldNote>;
  if (pending) return <FieldNote tone="pending">Saving…</FieldNote>;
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
    <div className="relative">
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
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}

/**
 * Link status is normally set by the automated checker (src/app/api/link-check),
 * but a processor can override it here — e.g. the checker flagged a link REMOVED
 * by mistake (a script hiccup, a redirect it didn't follow) and the link is
 * actually still live, so they flip it back to OK themselves. Any manual change
 * here counts as a fresh check and re-stamps today's date automatically.
 */
export function LinkStatusEditor({
  orderId,
  value,
  onSaved,
}: {
  orderId: string;
  value: string;
  onSaved: (status: string, extra?: Partial<Order>) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(next: string) {
    setError(null);
    startTransition(async () => {
      const res = await updateLinkStatusAction(orderId, next);
      if (res.ok) onSaved(next, res.extra as Partial<Order> | undefined);
      else setError(res.error ?? "Could not save.");
    });
  }

  return (
    <div className="relative">
      <select
        value={value}
        disabled={pending}
        onChange={(e) => handleChange(e.target.value)}
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
      >
        {!value && <option value="">Not checked yet</option>}
        {LINK_STATUS_OPTIONS.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}

/**
 * Marking this "Done" auto-stamps today's date as the client paid date (if
 * one isn't already set), the same way moving processing status to "Live"
 * auto-fills the live date.
 */
export function PaymentFromClientEditor({
  orderId,
  value,
  onSaved,
}: {
  orderId: string;
  value: string;
  onSaved: (status: string, extra?: Partial<Order>) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(next: string) {
    setError(null);
    startTransition(async () => {
      const res = await updatePaymentFromClientAction(orderId, next);
      if (res.ok) onSaved(next, res.extra as Partial<Order> | undefined);
      else setError(res.error ?? "Could not save.");
    });
  }

  return (
    <div className="relative">
      <select
        value={value}
        disabled={pending}
        onChange={(e) => handleChange(e.target.value)}
        className={clsx("w-full rounded-md border border-slate-300 px-2 py-1 text-sm", pending && "opacity-60")}
      >
        {!PAYMENT_FROM_CLIENT_OPTIONS.includes(value) && <option value={value}>{value || "-"}</option>}
        {PAYMENT_FROM_CLIENT_OPTIONS.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}

/** A plain text "Delete" link that asks for confirmation before actually
 *  firing — no custom modal, just the browser's own confirm() since this is
 *  a one-shot destructive action with nothing else to show. */
function DeleteOrderButton({
  orderId,
  onDeleted,
}: {
  orderId: string;
  onDeleted?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    if (!window.confirm(`Delete order ${orderId}? This can't be undone.`)) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteOrderAction(orderId);
      if (res.ok) onDeleted?.();
      else setError(res.error ?? "Could not delete.");
    });
  }

  return (
    <div className="flex items-center gap-2">
      {error && <span className="text-xs text-red-600">{error}</span>}
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="text-sm text-slate-400 hover:text-red-600 disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete order"}
      </button>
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
    <div className="relative">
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
      {error ? (
        <FieldNote tone="error">{error}</FieldNote>
      ) : savedTick ? (
        <FieldNote tone="success">Saved</FieldNote>
      ) : null}
    </div>
  );
}

export type ProcessorField = Exclude<
  EditableOrderField,
  "processingStatus" | "invoiceToClient" | "invoiceFromVendor" | "paymentFromClient"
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
    <div className="relative">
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
    <div className="relative mt-0.5">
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
    <div className="relative flex items-center gap-1">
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
    <div className="relative">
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
    <div className="relative">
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
      <SaveStatus pending={pending} error={error} />
    </div>
  );
}
