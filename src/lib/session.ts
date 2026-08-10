import type { Session } from "next-auth";

/**
 * next-auth@5 beta re-exports Session/JWT via `export *`/`export type` from
 * @auth/core, which does not pick up module augmentation declared against
 * "next-auth"/"next-auth/jwt". Rather than fight that, we assert the shape
 * we actually put on the token/session ourselves in src/lib/auth.ts.
 */
export interface AppSessionUser {
  id: string;
  role: string;
}

export function getSessionUser(session: Session | null): AppSessionUser | null {
  if (!session?.user) return null;
  return session.user as unknown as AppSessionUser;
}
