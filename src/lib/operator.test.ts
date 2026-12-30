import { describe, expect, it } from "vitest";
import { isOperatorRoute, operatorState, type OperatorTenant } from "./operator";

const base: OperatorTenant = {
  code: "acme", name: "Acme", status: "active", contract_amount: null, contract_starts_on: null, contract_ends_on: null,
  grace_days: 7, contract_note: null, days_left: null, in_grace: false, overdue: false, suspended_at: null, suspended_reason: null,
};

describe("isOperatorRoute", () => {
  it("allows only the routes of the console", () => {
    for (const p of ["tenants", "tenants/due", "tenants/acme", "tenants/acme-2", "tenants/acme/contract", "tenants/acme-2/suspend", "tenants/acme/resume", "enforce"]) {
      expect(isOperatorRoute(p), p).toBe(true);
    }
    for (const p of ["", "tenants/", "tenants/Acme", "tenants/a", "tenants/acme/", "tenants/Acme/contract", "tenants/acme/delete", "tenants/a/contract", "enforce/x", "../users", "tenants/acme/../x/contract"]) {
      expect(isOperatorRoute(p), p).toBe(false);
    }
  });
});

describe("operatorState", () => {
  it("puts what needs attention first", () => {
    expect(operatorState({ ...base, status: "suspended", overdue: true })).toBe("suspended");
    expect(operatorState({ ...base, overdue: true, days_left: -20 })).toBe("overdue");
    expect(operatorState({ ...base, in_grace: true, days_left: -2 })).toBe("grace");
    expect(operatorState({ ...base, days_left: 10 })).toBe("soon");
    expect(operatorState({ ...base, days_left: 31 })).toBe("ok");
    expect(operatorState(base)).toBe("open");
  });
});
