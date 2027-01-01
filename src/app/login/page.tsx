import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { LoginForm } from "@/features/auth/LoginForm";
import { brandingOf } from "@/lib/branding";
import { COOKIE } from "@/lib/constants";
import { requestHost, tenantFromHost, TENANT_BASE_DOMAIN } from "@/lib/tenant";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ notice?: string | string[] }> }) {
  const tenant = TENANT_BASE_DOMAIN ? tenantFromHost(requestHost(await headers())) : null;
  const { notice } = await searchParams;
  // After a sign out the form starts with the tenant that was used (the code is not a secret).
  const lastTenant = (await cookies()).get(COOKIE.tenant)?.value;
  // The name and the logo of the tenant, when the address (or the tenant used last) tells which one it is.
  const brand = await brandingOf(tenant ?? (TENANT_BASE_DOMAIN ? undefined : lastTenant));
  return (
    <LoginForm
      brand={brand ?? undefined}
      baseDomain={TENANT_BASE_DOMAIN || undefined}
      tenant={tenant ?? undefined}
      lastTenant={lastTenant}
      notice={notice === "password-reset" || notice === "password-changed" || notice === "suspended" ? notice : undefined}
    />
  );
}
