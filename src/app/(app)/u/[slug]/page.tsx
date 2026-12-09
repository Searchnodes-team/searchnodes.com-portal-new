import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Role } from "@/lib/types";

const ROLE_HOME: Record<Role, { href: string; label: string; description: string }> = {
  admin: { href: "/dashboard", label: "Dashboard", description: "Full overview, every order, team management." },
  sales: { href: "/sales", label: "My Orders", description: "Your clients' orders and sales incentive status." },
  processor: { href: "/processor", label: "Processing", description: "Orders assigned for processing (cost price only)." },
  outreacher: { href: "/outreacher", label: "Outreach", description: "Outreach and prospecting work." },
  accountant: { href: "/accountant", label: "Accounting", description: "Payments, invoices and incentive payouts." },
};

export default async function PersonalLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  // This is each person's own personalized URL — if the slug in the address
  // bar isn't theirs (an old bookmark, someone else's link), bounce them back
  // to their own rather than ever rendering a mismatch.
  if (session.user.slug !== slug) {
    redirect(`/u/${session.user.slug}`);
  }

  const roles = session.user.roles ?? [];

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">
        Welcome back, {session.user.name}
      </h1>
      <p className="mb-6 text-sm text-slate-500">
        {roles.length > 1
          ? "You have more than one role. Jump into either, or use the switcher in the top bar."
          : "Here's your dashboard."}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {roles.map((role) => {
          const info = ROLE_HOME[role];
          if (!info) return null;
          return (
            <Link
              key={role}
              href={info.href}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-400 hover:shadow-md"
            >
              <p className="text-sm font-semibold text-slate-900">{info.label}</p>
              <p className="mt-1 text-sm text-slate-500">{info.description}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
