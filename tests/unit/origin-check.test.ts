import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { assertTrustedOrigin, UntrustedOriginError } from "@/server/security/origin-check";

const ORIGINAL_URL = process.env.NEXTAUTH_URL;

beforeAll(() => {
  process.env.NEXTAUTH_URL = "https://optima-apartments.rw";
});

afterAll(() => {
  process.env.NEXTAUTH_URL = ORIGINAL_URL;
});

describe("assertTrustedOrigin", () => {
  it("passes when origin matches NEXTAUTH_URL", () => {
    const req = new Request("https://optima-apartments.rw/api/leases", {
      headers: { origin: "https://optima-apartments.rw" },
    });
    expect(() => assertTrustedOrigin(req)).not.toThrow();
  });

  it("throws when origin is missing", () => {
    const req = new Request("https://optima-apartments.rw/api/leases");
    expect(() => assertTrustedOrigin(req)).toThrow(UntrustedOriginError);
  });

  it("throws when origin does not match", () => {
    const req = new Request("https://optima-apartments.rw/api/leases", {
      headers: { origin: "https://evil.example" },
    });
    expect(() => assertTrustedOrigin(req)).toThrow(UntrustedOriginError);
  });
});
