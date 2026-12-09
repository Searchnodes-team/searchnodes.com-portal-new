"use client";

import type { Role } from "@/lib/types";

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "sales", label: "Sales" },
  { value: "processor", label: "Processor" },
  { value: "outreacher", label: "Outreacher" },
  { value: "accountant", label: "Accountant" },
];

export default function RoleCheckboxes({ defaultRoles = [] }: { defaultRoles?: Role[] }) {
  return (
    <div className="flex flex-wrap gap-3">
      {ROLE_OPTIONS.map((opt) => (
        <label key={opt.value} className="flex items-center gap-1.5 text-sm text-slate-700">
          <input
            type="checkbox"
            name="roles"
            value={opt.value}
            defaultChecked={defaultRoles.includes(opt.value)}
            className="rounded border-slate-300"
          />
          {opt.label}
        </label>
      ))}
    </div>
  );
}
