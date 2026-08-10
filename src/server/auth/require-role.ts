import type { Role } from "@/generated/prisma/client";

export class UnauthorizedError extends Error {
  constructor(message = "Not signed in") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Not permitted") {
    super(message);
    this.name = "ForbiddenError";
  }
}

type MinimalSession = { user: { id: string; role: string } | null } | null;

export function requireRole<T extends MinimalSession>(
  session: T,
  ...allowed: Role[]
): NonNullable<T>["user"] {
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  if (!allowed.includes(session.user.role as Role)) {
    throw new ForbiddenError(`Role ${session.user.role} cannot access this resource`);
  }
  return session.user as NonNullable<T>["user"];
}
