import { requireRole } from "@/lib/page-guard";
import { listUsers } from "@/lib/users";
import CreateUserForm from "./create-user-form";
import UserRow from "./user-row";
import { auth } from "@/auth";

export default async function ManageTeamPage() {
  await requireRole(["admin"]);
  const session = await auth();
  const users = await listUsers();

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-slate-900">Manage Team</h1>
      <p className="mb-6 text-sm text-slate-500">
        Create and manage every team account yourself — username, password, role(s) and whether they
        can switch between roles. Each person signs in with the username and password you set here.
      </p>

      <div className="space-y-6">
        <CreateUserForm />

        <div>
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Existing accounts</h2>
          <div className="space-y-2">
            {users.length === 0 && (
              <p className="text-sm text-slate-500">No other accounts yet.</p>
            )}
            {users.map((user) => (
              <UserRow key={user.id} user={user} isSelf={user.id === session?.user?.id} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
