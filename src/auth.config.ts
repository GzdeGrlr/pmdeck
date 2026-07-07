import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

/**
 * Edge-safe Auth.js config: no Prisma adapter here so it can run in
 * middleware. The full config (adapter + events) lives in src/auth.ts.
 */

const PROTECTED_PATHS = [
  /^\/dashboard/,
  /^\/projects/,
  /^\/generate/,
  /^\/outputs/,
  /^\/settings/,
];

export const authConfig = {
  providers: [Google],
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const isProtected = PROTECTED_PATHS.some((p) =>
        p.test(request.nextUrl.pathname),
      );
      if (isProtected && !isLoggedIn) return false; // redirects to /login
      return true;
    },
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
} satisfies NextAuthConfig;
