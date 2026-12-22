"use client";

import { useMemo, useState } from "react";
import type { ClientOrderView } from "@/lib/client-orders";
import { Card } from "../../ui";
import ExportCsvButton from "./export-csv-button";

/** A simple report the client can brand and print — built entirely from the
 *  real orders already shown elsewhere on this page (no fabricated metrics).
 *  "Print / Save PDF" uses the browser's own print dialog (window.print()),
 *  scoped to just this section via the .no-print rule in globals.css. */
export default function ReportBuilder({
  orders,
  defaultBrandName,
}: {
  orders: ClientOrderView[];
  defaultBrandName: string;
}) {
  const [brandName, setBrandName] = useState(defaultBrandName);
  const [period, setPeriod] = useState(() =>
    new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })
  );
  const [includeAnchors, setIncludeAnchors] = useState(true);

  const liveLinks = useMemo(() => orders.filter((o) => o.status === "Live"), [orders]);

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-4">
      <Card className="no-print space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-heading text-sm font-bold">Report Builder</div>
            <p className="text-xs text-adv-fg-faint">
              Brand it, then export a CSV or print it as a PDF for your own stakeholders.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ExportCsvButton orders={orders} />
            <button
              type="button"
              onClick={handlePrint}
              className="rounded-lg bg-brand-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-600"
            >
              Print / Save PDF
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs text-adv-fg-muted">
            Brand name on report
            <input
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-adv-border bg-adv-surface-1 px-3 py-2 text-sm text-adv-fg focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20"
            />
          </label>
          <label className="text-xs text-adv-fg-muted">
            Reporting period
            <input
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="mt-1 w-full rounded-lg border border-adv-border bg-adv-surface-1 px-3 py-2 text-sm text-adv-fg focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20"
            />
          </label>
          <label className="mt-auto flex items-center gap-2 pb-2.5 text-xs text-adv-fg-muted">
            <input
              type="checkbox"
              checked={includeAnchors}
              onChange={(e) => setIncludeAnchors(e.target.checked)}
              className="accent-brand-500"
            />
            Include target URLs &amp; anchor text
          </label>
        </div>
      </Card>

      <Card className="p-6">
        <header className="flex flex-col gap-2 border-b border-adv-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold text-brand-400">{brandName || "SearchNodes"} · Link Report</div>
            <h3 className="font-heading mt-1 text-lg font-extrabold">Live Backlinks</h3>
          </div>
          <div className="text-sm text-adv-fg-muted sm:text-right">{period}</div>
        </header>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-adv-border bg-adv-surface-1 p-3">
            <div className="text-xs text-adv-fg-faint">Live Links</div>
            <div className="font-heading mt-1 text-xl font-bold">{liveLinks.length}</div>
          </div>
          <div className="rounded-lg border border-adv-border bg-adv-surface-1 p-3">
            <div className="text-xs text-adv-fg-faint">Total Orders</div>
            <div className="font-heading mt-1 text-xl font-bold">{orders.length}</div>
          </div>
          <div className="rounded-lg border border-adv-border bg-adv-surface-1 p-3">
            <div className="text-xs text-adv-fg-faint">Invoiced</div>
            <div className="font-heading mt-1 text-xl font-bold">${orders.reduce((s, o) => s + o.sellPrice, 0)}</div>
          </div>
        </div>

        {liveLinks.length === 0 ? (
          <p className="mt-4 text-sm text-adv-fg-muted">No live links yet — this report will fill in as orders go live.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-adv-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-adv-surface-1 text-xs uppercase tracking-wide text-adv-fg-faint">
                <tr>
                  <th className="px-3 py-2">Publisher</th>
                  <th className="px-3 py-2">Format</th>
                  {includeAnchors && <th className="px-3 py-2">Anchor &amp; Target</th>}
                  <th className="px-3 py-2 text-right">Live Since</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-adv-border">
                {liveLinks.map((o) => (
                  <tr key={o.orderId}>
                    <td className="px-3 py-2 font-medium">{o.website || o.orderId}</td>
                    <td className="px-3 py-2 text-adv-fg-muted">{o.linkType}</td>
                    {includeAnchors && (
                      <td className="px-3 py-2 text-adv-fg-muted">
                        <div className="truncate">{o.targetUrl}</div>
                      </td>
                    )}
                    <td className="px-3 py-2 text-right text-adv-fg-faint">{o.liveDate ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
