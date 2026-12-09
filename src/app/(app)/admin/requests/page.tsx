import { requireRole } from "@/lib/page-guard";
import { getAdminClientRequests, getSalesClientRequests } from "@/lib/client-requests";
import { listUsers } from "@/lib/users";
import RequestsInbox from "@/components/requests-inbox";

export default async function AdminRequestsPage() {
  const { role, salesPersonName } = await requireRole(["admin", "sales"]);

  const requests =
    role === "admin"
      ? await getAdminClientRequests()
      : await getSalesClientRequests(salesPersonName ?? "");

  const salesPeople =
    role === "admin"
      ? (await listUsers())
          .filter((u) => u.roles.includes("sales") && u.salesPersonName)
          .map((u) => u.salesPersonName as string)
      : [];

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Client Requests</h1>
      <p className="mb-6 text-sm text-slate-500">
        {role === "admin"
          ? "Everyone who's submitted a request from the public catalog."
          : "Requests assigned to you."}
      </p>
      <RequestsInbox requests={requests} salesPeople={salesPeople} canAssign={role === "admin"} />
    </div>
  );
}
