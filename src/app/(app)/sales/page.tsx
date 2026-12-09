import { requireRole } from "@/lib/page-guard";
import { getOrders } from "@/lib/sheets";
import { getVisibleOrders } from "@/lib/view-filter";
import SalesView from "@/components/sales-view";

export default async function SalesPage() {
  const { role, salesPersonName, canViewCostPrice } = await requireRole(["admin", "sales"]);
  const allOrders = await getOrders();

  const salesPeople = Array.from(new Set(allOrders.map((o) => o.salesPerson))).sort();
  const lockedSalesPerson = role === "sales" ? salesPersonName : undefined;

  // Server-side filter + strip: a sales account only ever receives their own
  // orders, and cost price is stripped unless this specific person has been
  // granted it. Admin viewing this page sees everything, unstripped.
  const orders =
    role === "sales"
      ? getVisibleOrders(allOrders, "sales", salesPersonName, { canViewCostPrice })
      : allOrders;

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Sales View</h1>
      <p className="mb-6 text-sm text-slate-500">
        {lockedSalesPerson ? `Orders for ${lockedSalesPerson}` : "Pick a sales person and pay month."}
      </p>
      <SalesView
        orders={orders}
        salesPeople={salesPeople}
        lockedSalesPerson={lockedSalesPerson}
        showCostPrice={role === "admin" ? true : canViewCostPrice}
      />
    </div>
  );
}
