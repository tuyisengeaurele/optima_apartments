import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  // We control NEXTAUTH_URL per environment and always run behind a single
  // known domain, so trusting the request Host header (matched against it)
  // is safe here rather than a multi-tenant risk.
  trustHost: true,
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: { strategy: "jwt" },
  providers: [],
} satisfies NextAuthConfig;
