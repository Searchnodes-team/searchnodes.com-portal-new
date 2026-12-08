import Link from "next/link";
import { auth, signOut } from "@/auth";
import { getAllowlistEntry } from "@/lib/allowlist";

const LINKS_BY_ROLE: Record<string, { href: string; label: string }[]> = {
  admin: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/orders", label: "Orders" },
    { href: "/sales", label: "Sales View" },
    { href: "/processor", label: "Processor View" },
    { href: "/lost-links", label: "Lost Links" },
  ],
  sales: [{ href: "/sales", label: "My Orders" }],
  processor: [{ href: "/processor", label: "Processing" }],
};

export default async function Nav() {
  const session = await auth();
  const entry = getAllowlistEntry(session?.user?.email);
  const links = entry ? LINKS_BY_ROLE[entry.role] ?? [] : [];

  return (
    <nav className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <span className="text-sm font-semibold text-slate-900">SearchNodes Portal</span>
          <div className="flex gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500">{session?.user?.email}</span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="text-sm font-medium text-slate-500 hover:text-slate-900">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
