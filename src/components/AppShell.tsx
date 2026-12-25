"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logout } from "@/lib/api";
import { PermissionsProvider, useCan, usePermissionsReady } from "@/lib/can";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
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
    <PermissionsProvider>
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
          <NavLinks pathname={pathname} />
          <div className="sidebar-foot">
            <LangSwitch />
            <button type="button" className="btn btn-sm" onClick={signOut}>
              {t("nav.signOut")}
            </button>
          </div>
        </aside>
        <main className="main">
          {children}
        </main>
      </div>
    </PermissionsProvider>
  );
}

// The links of the screens the user may open: a link is shown when its list can be read. Account is for everybody.
function NavLinks({ pathname }: { pathname: string }) {
  const { t } = useI18n();
  const can = useCan();
  const ready = usePermissionsReady();
  const items: { href: string; label: MessageKey; path?: string }[] = [
    { href: "/users", label: "nav.users", path: "users" },
    { href: "/groups", label: "nav.groups", path: "groups" },
    { href: "/units", label: "nav.units", path: "units" },
    { href: "/positions", label: "nav.positions", path: "positions" },
    { href: "/account", label: "nav.account" },
  ];
  return (
    <nav className="nav" aria-label={t("nav.label")}>
      {items
        .filter((i) => !i.path || !ready || can("GET", i.path))
        .map((i) => (
          <Link key={i.href} href={i.href} aria-current={pathname.startsWith(i.href) ? "page" : undefined}>
            {t(i.label)}
          </Link>
        ))}
    </nav>
  );
}
