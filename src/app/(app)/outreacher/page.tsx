import { requireRole } from "@/lib/page-guard";

export default async function OutreacherPage() {
  await requireRole(["admin", "outreacher"]);

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Outreach</h1>
      <p className="mb-6 text-sm text-slate-500">
        A dedicated outreach/prospecting view isn&rsquo;t built yet — this is a placeholder so
        outreacher accounts can be created now. Tell Ahmad what you need tracked here and it&rsquo;ll
        get built in the next phase.
      </p>
    </div>
  );
}
