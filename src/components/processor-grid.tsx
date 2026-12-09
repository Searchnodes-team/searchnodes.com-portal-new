"use client";

import type { Order } from "@/lib/types";
import { AgeBadge } from "@/components/badge";
import { isLate, isAdvanceRequested } from "@/lib/business-rules";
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

/**
 * Processor's "sheet view": every column the Processing sheet had, laid out
 * in the row itself and editable in place — no click-through drawer needed
 * to see or change vendor details, live link, payments, writing status, etc.
 */
export default function ProcessorGrid({
  orders,
  statusOptions,
  onSaved,
}: {
  orders: Order[];
  statusOptions: string[];
  onSaved: (orderId: string, patch: Partial<Order>) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            {[
              "Order ID",
              "Age",
              "Client",
              "Website",
              "Deal type",
              "Vendor",
              "Vendor contact",
              "Cost",
              "Status",
              "Live URL",
              "Live date",
              "Invoice from vendor",
              "Payment to vendor",
              "Writing",
              "Notes",
            ].map((h) => (
              <th
                key={h}
                className="whitespace-nowrap px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {orders.map((o) => {
            const late = isLate(o);
            return (
              <tr
                key={o.orderId}
                className={clsx(isAdvanceRequested(o) && "bg-orange-50", late && "bg-red-50/40")}
              >
                <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">{o.orderId}</td>
                <td className="px-3 py-2">
                  <AgeBadge days={o.ageDays} late={late} />
                </td>
                <td className="min-w-[8rem] px-3 py-2 text-slate-700">{o.client}</td>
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
                    onSaved={(v) => onSaved(o.orderId, { processingStatus: v })}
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
              <td colSpan={15} className="px-3 py-8 text-center text-slate-400">
                No orders match.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
