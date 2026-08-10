import { describe, expect, it, beforeAll } from "vitest";
import { encryptField, decryptField } from "@/server/encryption/field-encryption";
import { hashForLookup } from "@/server/encryption/lookup-hash";

beforeAll(() => {
  process.env.FIELD_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
});

describe("field encryption", () => {
  it("round-trips a plaintext value", () => {
    const encrypted = encryptField("+250788123456");
    expect(encrypted).not.toBe("+250788123456");
    expect(decryptField(encrypted)).toBe("+250788123456");
  });

  it("produces different ciphertext for the same plaintext each time", () => {
    const a = encryptField("+250788123456");
    const b = encryptField("+250788123456");
    expect(a).not.toBe(b);
  });

  it("throws on a tampered payload", () => {
    const encrypted = encryptField("+250788123456");
    const tampered = encrypted.slice(0, -4) + "abcd";
    expect(() => decryptField(tampered)).toThrow();
  });

  it("throws on a malformed payload", () => {
    expect(() => decryptField("not-a-valid-payload")).toThrow("Malformed encrypted field payload");
  });
});

describe("lookup hash", () => {
  it("is deterministic for the same input", () => {
    expect(hashForLookup("+250788123456")).toBe(hashForLookup("+250788123456"));
  });

  it("differs for different input", () => {
    expect(hashForLookup("+250788123456")).not.toBe(hashForLookup("+250788999999"));
  });
});
