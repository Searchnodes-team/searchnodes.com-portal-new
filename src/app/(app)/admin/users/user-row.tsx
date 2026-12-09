"use client";

import { useActionState, useState } from "react";
import { updateUserAction, deleteUserAction } from "./actions";
import RoleCheckboxes from "./role-checkboxes";
import type { TeamUser } from "@/lib/types";

type ActionResult = { error?: string; ok?: boolean } | null;

export default function UserRow({ user, isSelf }: { user: TeamUser; isSelf: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(
    async (_prev, formData) => updateUserAction(user.id, formData),
    null
  );
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirm(`Remove ${user.name}'s account? They won't be able to sign in anymore.`)) return;
    setDeleting(true);
    const result = await deleteUserAction(user.id);
    setDeleting(false);
    if (result?.error) alert(result.error);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="text-sm font-medium text-slate-900">
            {user.name}{" "}
            <span className="font-normal text-slate-400">@{user.username}</span>
            {!user.active && (
              <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-600">
                Deactivated
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {user.roles.join(", ")} · /u/{user.slug}
            {user.allowRoleSwitch && user.roles.length > 1 ? " · role switcher on" : ""}
            {user.roles.includes("sales") && user.canViewCostPrice ? " · sees cost price" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            {open ? "Close" : "Edit"}
          </button>
          {!isSelf && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              {deleting ? "Removing…" : "Remove"}
            </button>
          )}
        </div>
      </div>

      {open && (
        <form action={formAction} className="space-y-4 border-t border-slate-100 px-4 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Full name</label>
              <input
                name="name"
                defaultValue={user.name}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Username</label>
              <input
                name="username"
                defaultValue={user.username}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                New password <span className="text-slate-400">(leave blank to keep current)</span>
              </label>
              <input
                name="password"
                type="password"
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
                defaultValue={user.salesPersonName ?? ""}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-600">Role(s)</label>
            <RoleCheckboxes defaultRoles={user.roles} />
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="allowRoleSwitch"
                defaultChecked={user.allowRoleSwitch}
                className="rounded border-slate-300"
              />
              Allow role switching
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="canViewCostPrice"
                defaultChecked={user.canViewCostPrice}
                className="rounded border-slate-300"
              />
              Can see cost price <span className="text-slate-400">(Sales only)</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="active"
                defaultChecked={user.active}
                className="rounded border-slate-300"
              />
              Account active (uncheck to block sign-in without deleting)
            </label>
          </div>

          {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
          {state?.ok && <p className="text-sm text-green-600">Saved.</p>}

          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save changes"}
          </button>
        </form>
      )}
    </div>
  );
}
