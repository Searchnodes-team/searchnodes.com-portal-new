import { requireRole } from "@/lib/page-guard";
import { getOrders } from "@/lib/sheets";
import { getVisibleOrders } from "@/lib/view-filter";
import OrderTable from "@/components/order-table";

export default async function AccountantPage() {
  await requireRole(["admin", "accountant"]);
  const allOrders = await getOrders();
  // Accountant sees full pricing (sell/cost/profit) across every order, like
  // admin, so payments and incentive payouts can be reconciled.
  const orders = getVisibleOrders(allOrders, "accountant");

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Accounting</h1>
      <p className="mb-6 text-sm text-slate-500">
        All orders with full pricing, for reconciling client payments, vendor payments and incentive
        payouts.
      </p>
      <OrderTable
        orders={orders}
        role="accountant"
        showFinancials
        showCostPrice
        showInvoice
        canEditInvoice
        canEditPaymentStatus
      />
    </div>
  );
}
