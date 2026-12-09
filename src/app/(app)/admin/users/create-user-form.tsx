"use client";

import { useActionState, useEffect, useRef } from "react";
import { createUserAction } from "./actions";
import RoleCheckboxes from "./role-checkboxes";

type ActionResult = { error?: string; ok?: boolean } | null;

async function action(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const result = await createUserAction(formData);
  return result;
}

export default function CreateUserForm() {
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(action, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
    >
      <h2 className="text-sm font-semibold text-slate-900">Create new account</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Full name</label>
          <input
            name="name"
            required
            placeholder="e.g. Ali Raza"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Username</label>
          <input
            name="username"
            required
            placeholder="e.g. ali"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Password</label>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            placeholder="At least 8 characters"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Sales person name <span className="text-slate-400">(only if Sales role)</span>
          </label>
          <input
            name="salesPersonName"
            placeholder="e.g. Amna"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      <div>
        <label className="mb-2 block text-xs font-medium text-slate-600">Role(s)</label>
        <RoleCheckboxes />
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="allowRoleSwitch" className="rounded border-slate-300" />
        Allow this person to switch between their roles (only matters if more than one role is checked)
      </label>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="canViewCostPrice" className="rounded border-slate-300" />
        Can see cost price <span className="text-slate-400">(Sales only — off by default)</span>
      </label>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-600">Account created.</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
      >
        {pending ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}
