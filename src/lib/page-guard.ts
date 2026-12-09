import { auth } from "@/auth";
import { redirect } from "next/navigation";
import type { Role } from "@/lib/types";

/**
 * Call at the top of any Server Component page. Redirects to /login if not
 * signed in, and to that user's own personalized home if signed in but their
 * *active* role isn't in `allowedRoles`.
 *
 * Checks the session's `activeRole` (not just "any role on the account"), so
 * a multi-role account that's currently switched to Processor view can't load
 * Sales-only data just because Sales is also one of their roles.
 */
export async function requireRole(allowedRoles: Role[]) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const activeRole = session.user.activeRole;
  if (!activeRole || !allowedRoles.includes(activeRole)) {
    redirect(`/u/${session.user.slug}`);
  }
  return {
    role: activeRole,
    salesPersonName: session.user.salesPersonName,
    canViewCostPrice: session.user.canViewCostPrice,
    slug: session.user.slug,
    name: session.user.name,
  };
}
