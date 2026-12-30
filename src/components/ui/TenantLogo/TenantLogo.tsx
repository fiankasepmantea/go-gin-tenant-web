"use client";

import { useState } from "react";
import { logoSrc } from "@/lib/api";
import styles from "./TenantLogo.module.css";

// The logo of a tenant. Nothing is drawn when there is none or it cannot be loaded. Decorative: the name of the
// tenant is always written next to it.
export function TenantLogo({ code, version, size = "md" }: { code: string; version?: string; size?: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = logoSrc(code, version);
  if (!code || failed === src) return null;
  return (
    <span className={`${styles["tenant-logo"]} ${styles[`tenant-logo-${size}`]}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- same-origin logo behind the proxy, already small */}
      <img src={src} alt="" onError={() => setFailed(src)} />
    </span>
  );
}
