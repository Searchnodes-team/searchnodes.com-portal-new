import { requireRole } from "@/lib/page-guard";
import { getOrders } from "@/lib/sheets";
import SalesView from "@/components/sales-view";

export default async function SalesPage() {
  const { role, salesPersonName } = await requireRole(["admin", "sales"]);
  const orders = await getOrders();

  const salesPeople = Array.from(new Set(orders.map((o) => o.salesPerson))).sort();
  const lockedSalesPerson = role === "sales" ? salesPersonName : undefined;

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Sales View</h1>
      <p className="mb-6 text-sm text-slate-500">
        {lockedSalesPerson ? `Orders for ${lockedSalesPerson}` : "Pick a sales person and pay month."}
      </p>
      <SalesView orders={orders} salesPeople={salesPeople} lockedSalesPerson={lockedSalesPerson} />
    </div>
  );
}
