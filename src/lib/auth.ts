import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "./auth.config";
import { prisma } from "./db";
import { verifyPassword } from "@/server/auth/password";
import { normalizePhone } from "@/server/auth/phone";
import { hashForLookup } from "@/server/encryption/lookup-hash";

const credentialsSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(8),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        identifier: { label: "Email or phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { identifier, password } = parsed.data;

        let user;
        if (identifier.includes("@")) {
          user = await prisma.user.findUnique({ where: { email: identifier.toLowerCase() } });
        } else {
          try {
            const phoneHash = hashForLookup(normalizePhone(identifier));
            user = await prisma.user.findUnique({ where: { phoneHash } });
          } catch {
            return null;
          }
        }

        if (!user || !user.emailVerifiedAt) return null;
        if (!(await verifyPassword(user.passwordHash, password))) return null;

        return {
          id: user.id,
          email: user.email,
          role: user.role,
          sessionInvalidatedAt: user.sessionInvalidatedAt.toISOString(),
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        const authUser = user as unknown as { role: string; sessionInvalidatedAt: string };
        token.role = authUser.role;
        token.sessionInvalidatedAt = authUser.sessionInvalidatedAt;
        return token;
      }

      const sessionInvalidatedAt = token.sessionInvalidatedAt as string | undefined;
      const invalidatedAt = sessionInvalidatedAt ? new Date(sessionInvalidatedAt) : null;
      const issuedAt = token.iat ? new Date(token.iat * 1000) : null;
      if (invalidatedAt && issuedAt && invalidatedAt > issuedAt) {
        return null;
      }

      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        const user = session.user as unknown as { id: string; role: string };
        user.id = token.sub;
        user.role = (token.role as string | undefined) ?? "";
      }
      return session;
    },
  },
});
