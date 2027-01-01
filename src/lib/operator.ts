// The operator console: types and the list of API routes its proxy (src/app/api/operator) may call.
// Safe to import from client code.

// Only what the console uses. Anything else is a 404 in the proxy, even if the API has it.
export const OPERATOR_ALLOWED = [/^tenants$/, /^tenants\/due$/, /^tenants\/[a-z0-9-]{2,63}$/, /^tenants\/[a-z0-9-]{2,63}\/(contract|suspend|resume)$/, /^enforce$/];

export function isOperatorRoute(sub: string): boolean {
  return OPERATOR_ALLOWED.some((re) => re.test(sub));
}

export interface OperatorTenant {
  code: string;
  name: string;
  status: "active" | "suspended";
  contract_amount: number | null;
  contract_starts_on: string | null;
  contract_ends_on: string | null;
  grace_days: number;
  contract_note: string | null;
  days_left: number | null;
  in_grace: boolean;
  overdue: boolean;
  suspended_at: string | null;
  suspended_reason: string | null;
}

export type OperatorState = "suspended" | "overdue" | "grace" | "soon" | "ok" | "open";

// What the operator should see first about a tenant. "soon" is a contract that ends within 30 days.
export function operatorState(t: OperatorTenant): OperatorState {
  if (t.status === "suspended") return "suspended";
  if (t.overdue) return "overdue";
  if (t.in_grace) return "grace";
  if (t.days_left === null) return "open";
  return t.days_left <= 30 ? "soon" : "ok";
}
