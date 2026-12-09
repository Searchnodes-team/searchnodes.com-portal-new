import { requireRole } from "@/lib/page-guard";
import { getVendorSubmissions } from "@/lib/vendor-submissions";
import VendorSubmissionsQueue from "@/components/vendor-submissions-queue";

export default async function VendorSubmissionsPage() {
  await requireRole(["admin"]);
  const submissions = await getVendorSubmissions();

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Vendor Site Submissions</h1>
      <p className="mb-6 text-sm text-slate-500">
        Websites publishers submitted through the public &quot;List Your Website&quot; form. Approving
        one adds it straight to the client catalog&apos;s inventory.
      </p>
      <VendorSubmissionsQueue submissions={submissions} />
    </div>
  );
}
