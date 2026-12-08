import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { isAllowed, getRole } from "@/lib/allowlist";

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Needed because this runs behind Vercel's proxy / a custom domain
  // (app.searchnodes.com) rather than a fixed local host.
  trustHost: true,
  providers: [Google],
  callbacks: {
    /**
     * Server-side gate: anyone can attempt Google sign-in, but only emails on
     * the allow-list are actually let in. This runs on the server during the
     * OAuth callback, so it can't be bypassed from the client.
     */
    async signIn({ user }) {
      return isAllowed(user.email);
    },
    async jwt({ token }) {
      if (token.email) {
        token.role = getRole(token.email) ?? undefined;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as string | undefined;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
});
