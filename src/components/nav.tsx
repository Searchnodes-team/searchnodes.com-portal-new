import Link from "next/link";
import { auth, signOut } from "@/auth";
import RoleSwitcher from "@/components/role-switcher";
import type { Role } from "@/lib/types";

const LINKS_BY_ROLE: Record<Role, { href: string; label: string }[]> = {
  admin: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/orders", label: "Orders" },
    { href: "/sales", label: "Sales View" },
    { href: "/processor", label: "Processor View" },
    { href: "/lost-links", label: "Lost Links" },
    { href: "/admin/requests", label: "Client Requests" },
    { href: "/admin/vendor-submissions", label: "Vendor Submissions" },
    { href: "/admin/users", label: "Manage Team" },
  ],
  sales: [
    { href: "/sales", label: "My Orders" },
    { href: "/admin/requests", label: "Client Requests" },
  ],
  processor: [{ href: "/processor", label: "Processing" }],
  outreacher: [{ href: "/outreacher", label: "Outreach" }],
  accountant: [{ href: "/accountant", label: "Accounting" }],
};

export default async function Nav() {
  const session = await auth();
  const user = session?.user;
  const activeRole = user?.activeRole;
  const links = activeRole ? LINKS_BY_ROLE[activeRole] ?? [] : [];

  return (
    <nav className="bg-brand-ink">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href={user ? `/u/${user.slug}` : "/"} className="text-sm font-bold tracking-tight">
            <span className="text-white">Search</span>
            <span className="sn-wordmark-accent">Nodes</span>
          </Link>
          <div className="flex gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {user && user.allowRoleSwitch && user.roles.length > 1 && (
            <RoleSwitcher roles={user.roles} activeRole={user.activeRole} />
          )}
          <span className="text-sm text-slate-400">{user?.name}</span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="text-sm font-medium text-slate-400 hover:text-white">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
