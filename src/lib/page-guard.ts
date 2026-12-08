import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getAllowlistEntry } from "@/lib/allowlist";
import type { Role } from "@/lib/types";

/**
 * Call at the top of any Server Component page. Redirects to /login if not
 * signed in, and to / if signed in but the role isn't in `allowedRoles`.
 * Returns the allow-list entry (role + salesPersonName) for convenience.
 */
export async function requireRole(allowedRoles: Role[]) {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/login");
  }
  const entry = getAllowlistEntry(session.user.email);
  if (!entry || !allowedRoles.includes(entry.role)) {
    redirect("/");
  }
  return { entry, email: session.user.email! };
}
