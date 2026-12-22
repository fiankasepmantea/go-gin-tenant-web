"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logout } from "@/lib/api";
import { PermissionsProvider } from "@/lib/can";
import { useI18n } from "@/i18n/provider";
import { LangSwitch } from "./LangSwitch";
import { ProfileChip } from "./ProfileCard";
import { TenantLogo } from "./TenantLogo";

export function AppShell({ tenant, children }: { tenant: string; children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();

  async function signOut() {
    await logout();
    window.location.assign("/login");
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-row">
            <TenantLogo code={tenant} size="sm" />
            <strong>{t("app.name")}</strong>
          </div>
          {tenant && (
            <span className="mono muted">
              {t("shell.tenant")}: {tenant}
            </span>
          )}
        </div>
        <ProfileChip />
        <nav className="nav" aria-label={t("nav.label")}>
          <Link href="/users" aria-current={pathname.startsWith("/users") ? "page" : undefined}>
            {t("nav.users")}
          </Link>
          <Link href="/groups" aria-current={pathname.startsWith("/groups") ? "page" : undefined}>
            {t("nav.groups")}
          </Link>
          <Link href="/units" aria-current={pathname.startsWith("/units") ? "page" : undefined}>
            {t("nav.units")}
          </Link>
          <Link href="/positions" aria-current={pathname.startsWith("/positions") ? "page" : undefined}>
            {t("nav.positions")}
          </Link>
          <Link href="/account" aria-current={pathname.startsWith("/account") ? "page" : undefined}>
            {t("nav.account")}
          </Link>
        </nav>
        <div className="sidebar-foot">
          <LangSwitch />
          <button type="button" className="btn btn-sm" onClick={signOut}>
            {t("nav.signOut")}
          </button>
        </div>
      </aside>
      <main className="main">
        <PermissionsProvider>{children}</PermissionsProvider>
      </main>
    </div>
  );
}
