import { describe, expect, it, vi } from "vitest";
import { recordAuditLog } from "@/server/audit/log";

describe("recordAuditLog", () => {
  it("writes an audit log row with the given fields", async () => {
    const create = vi.fn().mockResolvedValue({});
    const db = { auditLog: { create } };

    await recordAuditLog(db, {
      userId: "u1",
      action: "user.registered",
      targetType: "User",
      targetId: "u1",
      metadata: { role: "TENANT" },
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        userId: "u1",
        action: "user.registered",
        targetType: "User",
        targetId: "u1",
        metadata: { role: "TENANT" },
      },
    });
  });

  it("allows a null userId for pre-authentication events", async () => {
    const create = vi.fn().mockResolvedValue({});
    const db = { auditLog: { create } };

    await recordAuditLog(db, { userId: null, action: "auth.failed_login", targetType: "User" });

    expect(create).toHaveBeenCalledWith({
      data: {
        userId: null,
        action: "auth.failed_login",
        targetType: "User",
        targetId: undefined,
        metadata: undefined,
      },
    });
  });
});
