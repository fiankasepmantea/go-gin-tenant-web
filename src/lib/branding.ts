// Server side only: the public name and logo of a tenant, for the login page.
import { API_BASE } from "./server";
import { TENANT_CODE_RE } from "./tenant";

export interface Branding {
  code: string;
  name: string;
  hasLogo: boolean;
}

// null when the tenant is unknown, suspended or the API cannot be reached: the login page then looks as before.
export async function brandingOf(code: string | undefined): Promise<Branding | null> {
  const c = (code ?? "").trim().toLowerCase();
  if (!TENANT_CODE_RE.test(c)) return null;
  try {
    const res = await fetch(`${API_BASE}/public/tenants/${c}/branding`, { cache: "no-store", redirect: "manual" });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { code?: string; name?: string; has_logo?: boolean } };
    const d = body.data;
    if (!d || typeof d.code !== "string" || typeof d.name !== "string") return null;
    return { code: d.code, name: d.name, hasLogo: d.has_logo === true };
  } catch {
    return null;
  }
}
