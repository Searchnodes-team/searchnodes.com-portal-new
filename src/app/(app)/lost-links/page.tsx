import { requireRole } from "@/lib/page-guard";
import { getLostLinks } from "@/lib/sheets";
import { formatDisplayDate } from "@/lib/business-rules";

const VERDICT_COLORS: Record<string, string> = {
  "Not checked": "bg-slate-100 text-slate-600",
  "Really lost": "bg-rose-100 text-rose-700",
  "Script mistake": "bg-amber-100 text-amber-700",
  Fixed: "bg-emerald-100 text-emerald-700",
};

export default async function LostLinksPage() {
  await requireRole(["admin"]);
  const links = await getLostLinks();

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Lost Links</h1>
      <p className="mb-6 text-sm text-slate-500">
        Flagged by the link checker (REMOVED / CHANGED / PAGE DOWN). Display only in Phase 1 —
        verdicts are still set from the Processing sheet.
      </p>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Order ID</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Client</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Website</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Sales</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Status found</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Date flagged</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Verdict</th>
              <th className="px-3 py-2 text-left font-medium text-slate-500">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {links.map((l) => (
              <tr key={l.orderId}>
                <td className="px-3 py-2 font-medium text-slate-800">{l.orderId}</td>
                <td className="px-3 py-2 text-slate-700">{l.client}</td>
                <td className="px-3 py-2 text-slate-700">{l.website}</td>
                <td className="px-3 py-2 text-slate-700">{l.salesPerson}</td>
                <td className="px-3 py-2">
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
                    {l.statusFound}
                  </span>
                </td>
                <td className="px-3 py-2 text-slate-500">{formatDisplayDate(l.dateFlagged)}</td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      VERDICT_COLORS[l.verdict] ?? "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {l.verdict}
                  </span>
                </td>
                <td className="px-3 py-2 text-slate-600">{l.note || "-"}</td>
              </tr>
            ))}
            {links.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-slate-400">
                  No lost links flagged.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
