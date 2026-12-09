import { requireRole } from "@/lib/page-guard";
import { getOrders } from "@/lib/sheets";
import { getVisibleOrders } from "@/lib/view-filter";
import ProcessorView from "@/components/processor-view";

export default async function ProcessorPage() {
  const { role, name } = await requireRole(["admin", "processor"]);
  const allOrders = await getOrders();

  // Strip sell price / profit server-side for processor role before anything
  // reaches the client. Admin viewing this page also sees the processor-safe
  // version, matching what Ali/Inaam see.
  const orders = getVisibleOrders(allOrders, "processor");
  // Everyone gets the full processor list (not just admin) — the processor
  // column is already visible per-row in the grid, so this adds no new
  // exposure, and it's what lets a processor switch away from "my orders"
  // to see a colleague's queue or everyone's.
  const processors = Array.from(new Set(allOrders.map((o) => o.processor))).sort();

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Processor View</h1>
      <p className="mb-6 text-sm text-slate-500">Cost price only — client and incentive details are on Admin.</p>
      <ProcessorView
        orders={orders}
        processors={processors}
        defaultProcessor={role === "processor" ? (name ?? undefined) : undefined}
      />
    </div>
  );
}
