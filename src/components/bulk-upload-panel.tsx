"use client";

import { useState, useTransition, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import { bulkCreateOrdersAction, type BulkRowResult } from "@/lib/order-actions";
import { BULK_ORDER_COLUMNS, buildTemplateRows, parseBulkOrderRows, type ParsedBulkRow } from "@/lib/bulk-orders";

interface BulkUploadPanelProps {
  /** Only passed (and shown) when an admin is uploading on behalf of people. */
  salesPeople?: string[];
  onClose: () => void;
  onDone: (createdCount: number) => void;
}

/**
 * Right-side panel for uploading many orders at once from an Excel (.xlsx)
 * or CSV sheet. Parsing happens entirely in the browser (SheetJS) so the
 * person sees exactly what will be created, and can fix bad rows in their
 * own sheet, before anything touches the server. The server still
 * re-validates every row on submit — nothing from the browser is trusted
 * on its own.
 */
export default function BulkUploadPanel({ salesPeople, onClose, onDone }: BulkUploadPanelProps) {
  const isAdminMode = salesPeople !== undefined;
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedBulkRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [results, setResults] = useState<BulkRowResult[] | null>(null);
  const [pending, startTransition] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const validRows = rows.filter((r) => r.errors.length === 0);
  const invalidRows = rows.filter((r) => r.errors.length > 0);

  function downloadTemplate() {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(buildTemplateRows());
    ws["!cols"] = BULK_ORDER_COLUMNS.map(() => ({ wch: 28 }));
    XLSX.utils.book_append_sheet(wb, ws, "Orders");
    XLSX.writeFile(wb, "searchnodes-bulk-order-template.xlsx");
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file name after a fix
    if (!file) return;
    setResults(null);
    setSubmitError(null);
    setParseError(null);
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) {
        setParseError("That file doesn't have any sheet to read.");
        setRows([]);
        return;
      }
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: "" });
      if (json.length === 0) {
        setParseError("No rows found under the header row.");
        setRows([]);
        return;
      }
      setRows(parseBulkOrderRows(json, isAdminMode));
    } catch {
      setParseError("Couldn't read that file. Make sure it's a .xlsx, .xls or .csv file.");
      setRows([]);
    }
  }

  function handleSubmit() {
    if (validRows.length === 0) return;
    setSubmitError(null);
    startTransition(async () => {
      const res = await bulkCreateOrdersAction(
        validRows.map((r) => ({
          client: r.client,
          website: r.website,
          linkType: r.linkType,
          targetUrl: r.targetUrl,
          anchorText: r.anchorText,
          clientArticleDetails: r.clientArticleDetails,
          salesNotes: r.salesNotes,
          sellPrice: r.sellPrice,
          salesPerson: isAdminMode ? r.salesPerson : undefined,
        }))
      );
      if (res.results) {
        setResults(res.results);
        const created = res.results.filter((r) => r.ok).length;
        if (created > 0) onDone(created);
      }
      if (!res.ok && !res.results) {
        setSubmitError(res.error ?? "Could not upload orders.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-brand-ink/40 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 bg-brand-ink px-6 py-5 text-white">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Bulk upload orders</h2>
              <p className="mt-0.5 text-sm text-white/60">
                Upload an Excel or CSV sheet to create many orders at once.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-2 text-sm font-medium text-slate-700">Required columns</p>
            <ul className="space-y-1 text-xs text-slate-600">
              {BULK_ORDER_COLUMNS.map((c) => (
                <li key={c.key}>
                  <span className={c.required ? "font-semibold text-slate-800" : "font-medium text-slate-600"}>
                    {c.header}
                  </span>
                  {c.required && <span className="ml-1 text-rose-500">*</span>}
                  <span className="text-slate-400"> — {c.description}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={downloadTemplate}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3 py-1 text-xs font-medium text-brand-700 transition hover:border-brand-400 hover:bg-brand-50"
            >
              ⬇ Download template
            </button>
          </div>

          <div>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
              <span className="text-sm font-medium text-slate-700">
                {fileName ? `Selected: ${fileName}` : "Click to choose a .xlsx, .xls or .csv file"}
              </span>
              <span className="text-xs text-slate-400">Fill in the template above, then upload it here.</span>
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFile} />
            </label>
            {parseError && (
              <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {parseError}
              </div>
            )}
          </div>

          {rows.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-3 text-sm">
                <span className="font-medium text-slate-700">
                  {rows.length} row{rows.length === 1 ? "" : "s"} found
                </span>
                <span className="text-emerald-600">{validRows.length} ready</span>
                {invalidRows.length > 0 && (
                  <span className="text-rose-600">{invalidRows.length} need fixing</span>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-2 py-1.5 text-left font-medium">Row</th>
                      <th className="px-2 py-1.5 text-left font-medium">Client</th>
                      <th className="px-2 py-1.5 text-left font-medium">Website</th>
                      <th className="px-2 py-1.5 text-left font-medium">Deal type</th>
                      <th className="px-2 py-1.5 text-right font-medium">Sell</th>
                      {isAdminMode && <th className="px-2 py-1.5 text-left font-medium">Sales person</th>}
                      <th className="px-2 py-1.5 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {rows.map((r) => (
                      <tr key={r.rowNumber} className={r.errors.length > 0 ? "bg-rose-50/60" : undefined}>
                        <td className="px-2 py-1.5 text-slate-400">{r.rowNumber}</td>
                        <td className="px-2 py-1.5 text-slate-700">{r.client || "-"}</td>
                        <td className="px-2 py-1.5 text-slate-700">{r.website || "-"}</td>
                        <td className="px-2 py-1.5 text-slate-700">{r.linkType || "-"}</td>
                        <td className="px-2 py-1.5 text-right text-slate-700">
                          {r.sellPrice > 0 ? `$${r.sellPrice}` : "-"}
                        </td>
                        {isAdminMode && <td className="px-2 py-1.5 text-slate-700">{r.salesPerson || "-"}</td>}
                        <td className="px-2 py-1.5">
                          {r.errors.length === 0 ? (
                            <span className="text-emerald-600">Ready</span>
                          ) : (
                            <span className="text-rose-600" title={r.errors.join(" ")}>
                              {r.errors[0]}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {results && (
            <div className="space-y-2">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Created {results.filter((r) => r.ok).length} of {results.length} orders
                {results.some((r) => r.ok) && (
                  <>: {results.filter((r) => r.ok).map((r) => r.orderId).join(", ")}</>
                )}
                .
              </div>
              {results.some((r) => !r.ok) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {results
                    .filter((r) => !r.ok)
                    .map((r) => (
                      <div key={r.rowNumber}>
                        Row {r.rowNumber}: {r.error}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {submitError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {submitError}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-100 px-6 py-4">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-1.5 text-sm text-slate-500 hover:text-slate-700"
            >
              {results ? "Close" : "Cancel"}
            </button>
            {!results && (
              <button
                type="button"
                disabled={pending || validRows.length === 0}
                onClick={handleSubmit}
                className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
              >
                {pending
                  ? "Uploading…"
                  : `Upload ${validRows.length || ""} order${validRows.length === 1 ? "" : "s"}`.trim()}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
