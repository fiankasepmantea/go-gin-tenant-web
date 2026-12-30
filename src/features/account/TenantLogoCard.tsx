"use client";

import { useEffect, useRef, useState } from "react";
import { bff, removeLogo, uploadLogo } from "@/lib/api";
import type { Envelope, TenantInfo } from "@/lib/types";
import { useI18n } from "@/i18n/provider";
import { shrinkImage } from "@/lib/image";
import { TenantLogo } from "@/components/ui/TenantLogo/TenantLogo";
import styles from "./TenantLogoCard.module.css";

// Lets the administrator of the tenant change the logo that the login page and the apps show. A person whose
// group is not granted the endpoint (403) does not see this card at all.
export function TenantLogoCard() {
  const { t, errorText } = useI18n();
  const [info, setInfo] = useState<TenantInfo | null>(null);
  const [version, setVersion] = useState("0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const ctl = new AbortController();
    bff<Envelope<TenantInfo>>("tenant", { signal: ctl.signal })
      .then((r) => setInfo(r.data))
      .catch(() => undefined); // no permission, or the API is away: the card stays out of the way
    return () => ctl.abort();
  }, []);

  if (!info) return null;

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError(t("avatar.notImage"));
      return;
    }
    setBusy(true);
    try {
      const small = await shrinkImage(file);
      const r = await uploadLogo(small.blob, small.name);
      setInfo(r.data);
      setVersion(String(Date.now()));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const r = await removeLogo();
      setInfo(r.data);
      setVersion(String(Date.now()));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles["logo-card"]} aria-labelledby="logo-title">
      <h2 id="logo-title">{t("logo.title")}</h2>
      <div className="avatar-field">
        {info.has_logo ? <TenantLogo code={info.code} version={version} size="lg" /> : <span className="muted">{t("logo.none")}</span>}
        <div className="avatar-actions">
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            hidden
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = ""; // the same file can be chosen again
            }}
          />
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => input.current?.click()}>
            {info.has_logo ? t("logo.change") : t("logo.choose")}
          </button>
          {info.has_logo && (
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void remove()}>
              {t("logo.remove")}
            </button>
          )}
          <span className="muted">{t("logo.help")}</span>
          {error && (
            <span className="field-error" role="alert">
              {error}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
