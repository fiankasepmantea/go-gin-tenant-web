"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ApiError, forgotPassword, requestPasswordOtp, resetPasswordWithOtp } from "@/lib/api";
import { cleanCode } from "@/lib/otp";
import { ruleText, useI18n } from "@/i18n/provider";
import styles from "./ForgotPasswordForm.module.css";
import { AuthCard } from "@/components/ui/AuthCard/AuthCard";
import { PasswordInput } from "@/components/ui/PasswordInput/PasswordInput";

type Method = "link" | "email" | "whatsapp"; // a link by e-mail, or a one-time code by e-mail or WhatsApp

// Same three modes as the login form: the tenant comes from the address (subdomain mode), from a typed code, or,
// on the bare base domain, it is unknown and the visitor is sent to the tenant address.
export function ForgotPasswordForm({ tenant, baseDomain }: { tenant?: string; baseDomain?: string }) {
  const { t, errorText } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [method, setMethod] = useState<Method>("link");
  // Step two of the code flow: who asked, so the code and the new password can be sent with it.
  const [asked, setAsked] = useState<{ tenant: string; identifier: string } | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const tenantCode = tenant ?? String(data.get("tenant") ?? "");
    const identifier = String(data.get("identifier") ?? "");
    setPending(true);
    setError(null);
    try {
      if (method === "link") {
        await forgotPassword(tenantCode, identifier);
        setSent(true);
      } else {
        await requestPasswordOtp(tenantCode, identifier, method);
        setAsked({ tenant: tenantCode, identifier });
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setPending(false);
    }
  }

  async function onReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!asked) return;
    const f = new FormData(e.currentTarget);
    const next = String(f.get("new_password") ?? "");
    setError(null);
    setFields({});
    if (next !== String(f.get("confirm") ?? "")) {
      setFields({ confirm: t("reset.mismatch") });
      return;
    }
    setPending(true);
    try {
      await resetPasswordWithOtp(asked.tenant, asked.identifier, cleanCode(String(f.get("code") ?? "")), next);
      window.location.assign("/login?notice=password-reset");
    } catch (err) {
      setError(errorText(err));
      if (err instanceof ApiError) {
        const m: Record<string, string> = {};
        for (const d of err.details) m[d.field] = ruleText(t, d.rule);
        setFields(m);
      }
      setPending(false);
    }
  }

  const back = (
    <Link href="/login" className="btn">
      {t("forgot.back")}
    </Link>
  );

  if (baseDomain && !tenant) {
    return (
      <AuthCard title={t("forgot.title")} help={t("forgot.openTenant", { example: `acme.${baseDomain}` })}>
        {back}
      </AuthCard>
    );
  }

  if (sent) {
    return (
      <AuthCard title={t("forgot.title")}>
        <div className="alert alert-ok" role="status">
          {t("forgot.sent")}
        </div>
        {back}
      </AuthCard>
    );
  }

  if (asked) {
    return (
      <AuthCard title={t("forgot.title")} help={t("forgot.codeSent")}>
        <form onSubmit={onReset} className={styles["form"]}>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <div className="field">
            <label htmlFor="code">{t("otp.code")}</label>
            <input id="code" name="code" className="input mono" required inputMode="numeric" autoComplete="one-time-code" maxLength={12} aria-invalid={fields.code ? true : undefined} aria-describedby={fields.code ? "code-err" : undefined} />
            {fields.code && (
              <span id="code-err" className="field-error">
                {fields.code}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="new_password">{t("form.password")}</label>
            <PasswordInput id="new_password" name="new_password" required minLength={10} maxLength={1024} autoComplete="new-password" />
            {fields.new_password && <span className="field-error">{fields.new_password}</span>}
          </div>
          <div className="field">
            <label htmlFor="confirm">{t("reset.confirm")}</label>
            <PasswordInput id="confirm" name="confirm" required minLength={10} maxLength={1024} autoComplete="new-password" />
            {fields.confirm && <span className="field-error">{fields.confirm}</span>}
          </div>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? t("form.saving") : t("forgot.codeSubmit")}
          </button>
          <button type="button" className="btn" onClick={() => setAsked(null)}>
            {t("forgot.askAgain")}
          </button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("forgot.title")} help={t("forgot.help")}>
      <form onSubmit={onSubmit} className={styles["form"]}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {tenant ? (
          <p>
            <span className="muted">{t("login.tenantLabel")}: </span>
            <span className="mono">{tenant}</span>
          </p>
        ) : (
          <div className="field">
            <label htmlFor="tenant">{t("login.tenant")}</label>
            <input id="tenant" name="tenant" className="input mono" required autoCapitalize="none" spellCheck={false} autoComplete="organization" />
          </div>
        )}
        <div className="field">
          <label htmlFor="identifier">{t("forgot.identifier")}</label>
          <input id="identifier" name="identifier" className="input" required maxLength={255} autoCapitalize="none" spellCheck={false} autoComplete="username" />
        </div>
        <div className="field">
          <label htmlFor="method">{t("forgot.method")}</label>
          <select id="method" className="select" value={method} onChange={(e) => setMethod(e.target.value as Method)}>
            <option value="link">{t("forgot.method.link")}</option>
            <option value="email">{t("forgot.method.email")}</option>
            <option value="whatsapp">{t("forgot.method.whatsapp")}</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? t("forgot.submitting") : method === "link" ? t("forgot.submit") : t("otp.send")}
        </button>
        {back}
      </form>
    </AuthCard>
  );
}
