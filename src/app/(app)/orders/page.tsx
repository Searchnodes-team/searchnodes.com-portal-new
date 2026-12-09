import { requireRole } from "@/lib/page-guard";
import { getOrders } from "@/lib/sheets";
import OrderTable from "@/components/order-table";

export default async function OrdersPage() {
  await requireRole(["admin"]);
  const orders = await getOrders();

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Orders</h1>
      <p className="mb-6 text-sm text-slate-500">All running work across the team.</p>
      <OrderTable
        orders={orders}
        role="admin"
        showFinancials
        showCostPrice
        showInvoice
        canEditStatus
        canEditInvoice
        canEditProcessorFields
        canEditSalesFields
        canEditPaymentStatus
        canDelete
        showLiveLinkColumns
        showProcessorFilter
      />
    </div>
  );
}
