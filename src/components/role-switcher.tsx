"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Role } from "@/lib/types";

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  sales: "Sales",
  processor: "Processor",
  outreacher: "Outreacher",
  accountant: "Accountant",
};

const ROLE_HOME: Record<Role, string> = {
  admin: "/dashboard",
  sales: "/sales",
  processor: "/processor",
  outreacher: "/outreacher",
  accountant: "/accountant",
};

/**
 * Lets a person with more than one role (e.g. Ali: Outreacher + Processor)
 * switch which role's view they're in. Only rendered at all when the admin
 * has turned "allow role switch" on for that specific account.
 */
export default function RoleSwitcher({ roles, activeRole }: { roles: Role[]; activeRole: Role }) {
  const { update } = useSession();
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  async function switchTo(role: Role) {
    if (role === activeRole || switching) return;
    setSwitching(true);
    await update({ activeRole: role });
    router.push(ROLE_HOME[role]);
    router.refresh();
    setSwitching(false);
  }

  return (
    <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
      {roles.map((role) => (
        <button
          key={role}
          type="button"
          onClick={() => switchTo(role)}
          disabled={switching}
          className={`rounded px-2.5 py-1 text-xs font-medium transition ${
            role === activeRole
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          {ROLE_LABEL[role]}
        </button>
      ))}
    </div>
  );
}
