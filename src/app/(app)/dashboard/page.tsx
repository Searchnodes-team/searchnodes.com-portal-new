import { requireRole } from "@/lib/page-guard";
import { getOrders } from "@/lib/sheets";
import { computeDashboardMetrics, unfinishedCount } from "@/lib/dashboard-metrics";
import { isUsingMockData } from "@/lib/sheets";

function Card({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

export default async function DashboardPage() {
  await requireRole(["admin"]);
  const orders = await getOrders();
  const metrics = computeDashboardMetrics(orders);
  const unfinished = unfinishedCount(orders);

  return (
    <div>
      <div className="mb-1 flex items-center gap-3">
        <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
        {isUsingMockData() && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
            Showing placeholder data — connect the Sheets service account to go live
          </span>
        )}
      </div>
      <p className="mb-6 text-sm text-slate-500">All-time totals across every order.</p>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card label="Total orders" value={String(metrics.totalOrders)} sub={`${unfinished} unfinished`} />
        <Card label="Revenue" value={`$${metrics.revenue.toLocaleString()}`} />
        <Card label="Cost" value={`$${metrics.cost.toLocaleString()}`} />
        <Card label="Profit" value={`$${metrics.profit.toLocaleString()}`} sub={`${metrics.marginPct}% margin`} />
      </div>

      <div className="mb-8 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">
            Current pay month — {metrics.currentPayMonth.label}
          </h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-400">Orders</dt>
              <dd className="font-medium text-slate-800">{metrics.currentPayMonth.orderCount}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Revenue</dt>
              <dd className="font-medium text-slate-800">
                ${metrics.currentPayMonth.revenue.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Cost</dt>
              <dd className="font-medium text-slate-800">
                ${metrics.currentPayMonth.cost.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Profit</dt>
              <dd className="font-medium text-slate-800">
                ${metrics.currentPayMonth.profit.toLocaleString()}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Incentives</h2>
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-slate-400">Sales earned</dt>
              <dd className="font-medium text-slate-800">
                ${metrics.salesIncentive.earned.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Sales payable</dt>
              <dd className="font-medium text-slate-800">
                ${metrics.salesIncentive.payable.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Sales paid</dt>
              <dd className="font-medium text-slate-800">
                ${metrics.salesIncentive.paid.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Processor paid</dt>
              <dd className="font-medium text-slate-800">
                ₨{metrics.processorIncentivePkr.paid.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Processor waiting</dt>
              <dd className="font-medium text-slate-800">
                ₨{metrics.processorIncentivePkr.waiting.toLocaleString()}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Orders by status</h2>
        <ul className="divide-y divide-slate-100">
          {metrics.byStatus.map((s) => (
            <li key={s.status} className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-700">{s.status}</span>
              <span className="font-medium text-slate-900">{s.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
