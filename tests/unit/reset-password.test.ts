import { describe, expect, it, vi } from "vitest";
import { resetPasswordWithToken } from "@/server/auth/reset-password";
import { hashToken } from "@/server/auth/tokens";

function makeDb(record: { id: string; userId: string; tokenHash: string; expiresAt: Date } | null) {
  return {
    passwordResetToken: {
      findUnique: vi.fn().mockResolvedValue(record),
      delete: vi.fn().mockResolvedValue({}),
    },
    user: { update: vi.fn().mockResolvedValue({}) },
  };
}

describe("resetPasswordWithToken", () => {
  it("updates the password hash and invalidates existing sessions", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("good-token"),
      expiresAt: new Date(Date.now() + 1000 * 60),
    });

    const result = await resetPasswordWithToken(db, "good-token", "new-password-123");

    expect(result.ok).toBe(true);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { passwordHash: expect.any(String), sessionInvalidatedAt: expect.any(Date) },
    });
  });

  it("fails on an expired token", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("expired"),
      expiresAt: new Date(Date.now() - 1000),
    });
    const result = await resetPasswordWithToken(db, "expired", "new-password-123");
    expect(result.ok).toBe(false);
  });

  it("fails on an unknown token", async () => {
    const db = makeDb(null);
    const result = await resetPasswordWithToken(db, "unknown", "new-password-123");
    expect(result.ok).toBe(false);
  });
});
