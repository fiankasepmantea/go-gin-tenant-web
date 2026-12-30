"use client";

import { useState, type FormEvent } from "react";
import { ApiError, operatorLogin } from "@/lib/api";
import { useI18n } from "@/i18n/provider";
import { AuthCard } from "@/components/ui/AuthCard/AuthCard";
import { PasswordInput } from "@/components/ui/PasswordInput/PasswordInput";

// The operator signs in with one secret key, not with an account of a tenant.
export function OperatorLogin() {
  const { t, errorText } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const key = String(new FormData(e.currentTarget).get("key") ?? "");
    setPending(true);
    setError(null);
    try {
      await operatorLogin(key);
      window.location.assign("/operator"); // full navigation so the server reads the new cookie
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      setError(code === "unauthorized" ? t("operator.wrongKey") : code === "not_found" ? t("operator.off") : errorText(err));
      setPending(false);
    }
  }

  return (
    <AuthCard title={t("operator.loginTitle")} help={t("operator.loginHelp")}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="operator-key">{t("operator.key")}</label>
          <PasswordInput id="operator-key" name="key" autoComplete="off" required maxLength={200} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? t("login.submitting") : t("login.submit")}
        </button>
      </form>
    </AuthCard>
  );
}
