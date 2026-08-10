import type { PrismaClient } from "@/generated/prisma/client";
import { hashToken } from "./tokens";

type Db = {
  emailVerificationToken: Pick<PrismaClient["emailVerificationToken"], "findUnique" | "delete">;
  user: Pick<PrismaClient["user"], "update">;
};

export async function verifyEmailToken(
  db: Db,
  token: string
): Promise<{ ok: boolean; message: string }> {
  const tokenHash = hashToken(token);
  const record = await db.emailVerificationToken.findUnique({ where: { tokenHash } });

  if (!record) {
    return { ok: false, message: "This verification link is invalid or has already been used." };
  }
  if (record.expiresAt < new Date()) {
    return { ok: false, message: "This verification link has expired. Request a new one." };
  }

  await db.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } });
  await db.emailVerificationToken.delete({ where: { id: record.id } });

  return { ok: true, message: "Email verified. You can now log in." };
}
