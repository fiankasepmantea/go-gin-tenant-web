import { describe, expect, it } from "vitest";
import { isOperatorLogin, isOperatorPath, isPublicPath } from "./paths";

describe("isPublicPath", () => {
  it("allows the pages that need no session", () => {
    for (const p of ["/login", "/forgot-password", "/reset-password", "/login/"]) expect(isPublicPath(p), p).toBe(true);
  });

  it("requires a session for everything else", () => {
    for (const p of ["/", "/users", "/groups", "/units", "/positions", "/account", "/login-admin", "/reset-password/x", "/forgot-password-now"]) {
      expect(isPublicPath(p), p).toBe(false);
    }
  });
});

describe("operator paths", () => {
  it("recognizes the console and its login page", () => {
    for (const p of ["/operator", "/operator/", "/operator/login"]) expect(isOperatorPath(p), p).toBe(true);
    for (const p of ["/operators", "/users", "/api/operator"]) expect(isOperatorPath(p), p).toBe(false);
    expect(isOperatorLogin("/operator/login")).toBe(true);
    expect(isOperatorLogin("/operator")).toBe(false);
  });

  it("does not make the operator pages public for tenant users", () => {
    expect(isPublicPath("/operator")).toBe(false);
  });
});
