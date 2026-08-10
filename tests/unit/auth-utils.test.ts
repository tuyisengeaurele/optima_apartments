import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { generateToken, hashToken } from "@/server/auth/tokens";
import { normalizePhone } from "@/server/auth/phone";

describe("password hashing", () => {
  it("verifies a correct password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword(hash, "correct-horse-battery-staple")).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword(hash, "wrong-password")).toBe(false);
  });
});

describe("token generation", () => {
  it("produces a token whose hash matches hashToken", () => {
    const { token, tokenHash } = generateToken();
    expect(hashToken(token)).toBe(tokenHash);
  });

  it("produces different tokens each call", () => {
    expect(generateToken().token).not.toBe(generateToken().token);
  });
});

describe("normalizePhone", () => {
  it("normalizes a local 07xxxxxxxx number", () => {
    expect(normalizePhone("0788123456")).toBe("+250788123456");
  });

  it("normalizes a number already in +250 format", () => {
    expect(normalizePhone("+250788123456")).toBe("+250788123456");
  });

  it("normalizes a number with spaces", () => {
    expect(normalizePhone("078 812 3456")).toBe("+250788123456");
  });

  it("throws on an unrecognized format", () => {
    expect(() => normalizePhone("12345")).toThrow();
  });
});
