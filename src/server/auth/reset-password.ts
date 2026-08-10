import type { PrismaClient } from "@/generated/prisma/client";
import { hashToken } from "./tokens";
import { hashPassword } from "./password";

type Db = {
  passwordResetToken: Pick<PrismaClient["passwordResetToken"], "findUnique" | "delete">;
  user: Pick<PrismaClient["user"], "update">;
};

export async function resetPasswordWithToken(
  db: Db,
  token: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  const tokenHash = hashToken(token);
  const record = await db.passwordResetToken.findUnique({ where: { tokenHash } });

  if (!record) {
    return { ok: false, message: "This reset link is invalid or has already been used." };
  }
  if (record.expiresAt < new Date()) {
    return { ok: false, message: "This reset link has expired. Request a new one." };
  }

  const passwordHash = await hashPassword(newPassword);

  await db.user.update({
    where: { id: record.userId },
    data: { passwordHash, sessionInvalidatedAt: new Date() },
  });
  await db.passwordResetToken.delete({ where: { id: record.id } });

  return { ok: true, message: "Password updated. You can log in with your new password." };
}
