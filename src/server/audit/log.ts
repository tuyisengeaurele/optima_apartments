import type { PrismaClient, Prisma } from "@/generated/prisma/client";

interface AuditLogInput {
  userId: string | null;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Prisma.InputJsonValue;
}

export async function recordAuditLog(
  db: { auditLog: Pick<PrismaClient["auditLog"], "create"> },
  input: AuditLogInput
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadata: input.metadata,
    },
  });
}
