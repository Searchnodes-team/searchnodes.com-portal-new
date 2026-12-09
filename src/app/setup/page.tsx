import { redirect } from "next/navigation";
import { countUsers, createUser, usernameTaken } from "@/lib/users";
import { signIn } from "@/auth";

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  // Once any account exists, this page is done being useful — send people to
  // the real login instead so it can't be used to create extra admins later.
  const existingUsers = await countUsers();
  if (existingUsers > 0) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-ink">
      <div className="w-full max-w-sm rounded-xl border border-white/10 bg-white p-8 shadow-xl">
        <h1 className="text-xl font-bold tracking-tight">
          <span className="text-slate-900">Welcome to Search</span>
          <span className="sn-wordmark-accent">Nodes</span>
          <span className="text-slate-900"> Portal</span>
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          No accounts exist yet. Create the first admin account — this will be you.
        </p>
        <form
          action={async (formData: FormData) => {
            "use server";
            const name = String(formData.get("name") ?? "").trim();
            const username = String(formData.get("username") ?? "").trim();
            const password = String(formData.get("password") ?? "");

            if (!name || !username || password.length < 8) {
              redirect("/setup?error=invalid");
            }
            // Race-safety: re-check right before creating, in case two people
            // somehow hit this at once.
            if ((await countUsers()) > 0) {
              redirect("/login");
            }
            if (await usernameTaken(username)) {
              redirect("/setup?error=taken");
            }
            await createUser({
              name,
              username,
              password,
              roles: ["admin"],
              allowRoleSwitch: false,
            });
            await signIn("credentials", { username, password, redirectTo: "/" });
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor="name" className="mb-1 block text-xs font-medium text-slate-600">
              Your name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              autoFocus
              placeholder="Ahmad Farid"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <div>
            <label htmlFor="username" className="mb-1 block text-xs font-medium text-slate-600">
              Choose a username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              required
              placeholder="ahmad"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-slate-600">
              Choose a password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          {error === "invalid" && (
            <p className="text-xs text-red-600">
              Please fill in every field (password needs at least 8 characters).
            </p>
          )}
          {error === "taken" && (
            <p className="text-xs text-red-600">That username is already taken.</p>
          )}
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            Create admin account &amp; sign in
          </button>
        </form>
      </div>
    </div>
  );
}
