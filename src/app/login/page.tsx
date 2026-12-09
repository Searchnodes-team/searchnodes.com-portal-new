import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { countUsers } from "@/lib/users";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  // Bootstrap: if there are no accounts at all yet, send whoever lands here
  // to create the first admin account instead of showing a login form nobody
  // can possibly pass.
  const existingUsers = await countUsers();
  if (existingUsers === 0) {
    redirect("/setup");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-ink">
      <div className="w-full max-w-sm rounded-xl border border-white/10 bg-white p-8 shadow-xl">
        <h1 className="text-xl font-bold tracking-tight">
          <span className="text-slate-900">Search</span>
          <span className="sn-wordmark-accent">Nodes</span>
          <span className="ml-1.5 text-sm font-medium text-slate-400">Portal</span>
        </h1>
        <p className="mt-1 text-sm text-slate-500">Internal team sign-in</p>
        <form
          action={async (formData: FormData) => {
            "use server";
            const username = String(formData.get("username") ?? "");
            const password = String(formData.get("password") ?? "");
            try {
              await signIn("credentials", { username, password, redirectTo: "/" });
            } catch (err) {
              if (err instanceof AuthError) {
                redirect("/login?error=invalid");
              }
              throw err;
            }
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor="username" className="mb-1 block text-xs font-medium text-slate-600">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              required
              autoFocus
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-slate-600">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          {error && (
            <p className="text-xs text-red-600">Incorrect username or password.</p>
          )}
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            Sign in
          </button>
        </form>
        <p className="mt-4 text-xs text-slate-400">
          Accounts are created by your admin. Contact them if you need access.
        </p>
      </div>
    </div>
  );
}
