import { describe, expect, it, vi } from "vitest";
import { verifyEmailToken } from "@/server/auth/verify-email";
import { hashToken } from "@/server/auth/tokens";

function makeDb(record: { userId: string; tokenHash: string; expiresAt: Date; id: string } | null) {
  return {
    emailVerificationToken: {
      findUnique: vi.fn().mockResolvedValue(record),
      delete: vi.fn().mockResolvedValue({}),
    },
    user: { update: vi.fn().mockResolvedValue({}) },
  };
}

describe("verifyEmailToken", () => {
  it("verifies the user and deletes the token when valid", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("good-token"),
      expiresAt: new Date(Date.now() + 1000 * 60),
    });

    const result = await verifyEmailToken(db, "good-token");

    expect(result.ok).toBe(true);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { emailVerifiedAt: expect.any(Date) },
    });
  });

  it("fails when the token does not exist", async () => {
    const db = makeDb(null);
    const result = await verifyEmailToken(db, "unknown-token");
    expect(result.ok).toBe(false);
  });

  it("fails when the token has expired", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("expired-token"),
      expiresAt: new Date(Date.now() - 1000),
    });
    const result = await verifyEmailToken(db, "expired-token");
    expect(result.ok).toBe(false);
    expect(result.message).toContain("expired");
  });
});
