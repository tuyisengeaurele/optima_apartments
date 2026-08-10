import { describe, expect, it } from "vitest";
import { requireRole, UnauthorizedError, ForbiddenError } from "@/server/auth/require-role";

describe("requireRole", () => {
  it("returns the user when session exists and role is allowed", () => {
    const session = { user: { id: "u1", role: "ADMIN" } };
    expect(requireRole(session, "ADMIN")).toEqual(session.user);
  });

  it("allows any of multiple permitted roles", () => {
    const session = { user: { id: "u1", role: "AGENT" } };
    expect(requireRole(session, "LANDLORD", "AGENT")).toEqual(session.user);
  });

  it("throws UnauthorizedError when there is no session", () => {
    expect(() => requireRole(null, "ADMIN")).toThrow(UnauthorizedError);
  });

  it("throws UnauthorizedError when session has no user", () => {
    expect(() => requireRole({ user: null }, "ADMIN")).toThrow(UnauthorizedError);
  });

  it("throws ForbiddenError when the role is not permitted", () => {
    const session = { user: { id: "u1", role: "TENANT" } };
    expect(() => requireRole(session, "ADMIN")).toThrow(ForbiddenError);
  });
});
