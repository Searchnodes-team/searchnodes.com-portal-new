import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { verifyLogin } from "@/lib/users";
import type { Role } from "@/lib/types";

export const { handlers, auth, signIn, signOut, unstable_update: updateSession } = NextAuth({
  // Needed because this runs behind Vercel's proxy / a custom domain
  // (app.searchnodes.com) rather than a fixed local host.
  trustHost: true,
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username = credentials?.username;
        const password = credentials?.password;
        if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
          return null;
        }
        // All the real gating (does this account exist, is it active, does
        // the password hash match) happens server-side in verifyLogin.
        const user = await verifyLogin(username, password);
        if (!user) return null;
        return {
          id: user.id,
          name: user.name,
          slug: user.slug,
          roles: user.roles,
          allowRoleSwitch: user.allowRoleSwitch,
          salesPersonName: user.salesPersonName ?? null,
          canViewCostPrice: user.canViewCostPrice,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // `user` is only present on the initial sign-in call; persist what we
      // need onto the long-lived JWT so later requests don't re-hit the DB.
      if (user) {
        token.userId = user.id as string;
        token.slug = (user as { slug: string }).slug;
        token.roles = (user as { roles: Role[] }).roles;
        token.allowRoleSwitch = (user as { allowRoleSwitch: boolean }).allowRoleSwitch;
        token.salesPersonName = (user as { salesPersonName: string | null }).salesPersonName ?? undefined;
        token.canViewCostPrice = (user as { canViewCostPrice: boolean }).canViewCostPrice;
        // Default active role = first/primary role on the account.
        token.activeRole = (user as { roles: Role[] }).roles[0];
      }
      // The role switcher calls updateSession({ activeRole }) — handle that
      // here rather than trusting a client-supplied role blindly: only
      // accept it if it's actually one of this account's own roles.
      if (trigger === "update" && session?.activeRole) {
        const roles = (token.roles as Role[] | undefined) ?? [];
        if (token.allowRoleSwitch && roles.includes(session.activeRole as Role)) {
          token.activeRole = session.activeRole as Role;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.slug = token.slug as string;
        session.user.roles = token.roles as Role[];
        session.user.allowRoleSwitch = token.allowRoleSwitch as boolean;
        session.user.salesPersonName = token.salesPersonName as string | undefined;
        session.user.canViewCostPrice = token.canViewCostPrice as boolean;
        session.user.activeRole = token.activeRole as Role;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
});
