"use client";

import { useState, type FormEvent } from "react";
import { ApiError, operatorApi } from "@/lib/api";
import type { OperatorTenant } from "@/lib/operator";
import { ruleText, useI18n } from "@/i18n/provider";
import styles from "./OperatorTenantDialog.module.css";
import { Dialog } from "@/components/ui/Dialog/Dialog";
import { PasswordInput } from "@/components/ui/PasswordInput/PasswordInput";

// Creates a tenant with its first administrator (group "admin", access to everything), or, with `tenant`, renames one.
// The logo is set later by the administrator of the tenant on the Account page.
export function OperatorTenantDialog({ tenant, onClose, onSaved }: { tenant?: OperatorTenant; onClose: () => void; onSaved: () => void }) {
  const { t, errorText } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "").trim();
    setPending(true);
    setError(null);
    setFields({});
    try {
      if (tenant) {
        await operatorApi(`tenants/${tenant.code}`, { method: "PATCH", body: JSON.stringify({ name: s("name") }) });
      } else {
        await operatorApi("tenants", {
          method: "POST",
          body: JSON.stringify({
            code: s("code").toLowerCase(),
            name: s("name"),
            admin: { username: s("admin_username"), email: s("admin_email"), name: s("admin_name"), password: String(f.get("admin_password") ?? "") },
          }),
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
      if (err instanceof ApiError) {
        const m: Record<string, string> = {};
        for (const d of err.details) m[d.field.replace(/^admin\./, "admin_")] = ruleText(t, d.rule);
        setFields(m);
      }
      setPending(false);
    }
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, help?: string) => (
    <div className="field">
      <label htmlFor={`t-${name}`}>{label}</label>
      <input
        id={`t-${name}`}
        name={name}
        className="input"
        required
        autoComplete="off"
        aria-invalid={fields[name] ? true : undefined}
        aria-describedby={fields[name] ? `t-${name}-err` : help ? `t-${name}-help` : undefined}
        {...props}
      />
      {help && !fields[name] && (
        <span id={`t-${name}-help`} className="muted">
          {help}
        </span>
      )}
      {fields[name] && (
        <span id={`t-${name}-err`} className="field-error">
          {fields[name]}
        </span>
      )}
    </div>
  );

  return (
    <Dialog open onClose={onClose} title={tenant ? t("operator.renameTitle", { name: tenant.name }) : t("operator.newTitle")}>
      <form onSubmit={onSubmit} className={styles["form"]}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {!tenant && field("code", t("operator.code"), { minLength: 2, maxLength: 63, pattern: "[a-z0-9]([a-z0-9\\-]*[a-z0-9])?", autoCapitalize: "none", spellCheck: false, className: "input mono" }, t("operator.codeHelp"))}
        {field("name", t("operator.name"), { maxLength: 200, defaultValue: tenant?.name ?? "" })}
        {!tenant && (
          <>
            <h3 className={styles["heading"]}>{t("operator.adminHeading")}</h3>
            {field("admin_name", t("operator.adminName"), { maxLength: 100 })}
            {field("admin_username", t("operator.adminUsername"), { minLength: 3, maxLength: 64, autoCapitalize: "none", spellCheck: false })}
            {field("admin_email", t("operator.adminEmail"), { type: "email", maxLength: 254 })}
            <div className="field">
              <label htmlFor="t-admin_password">{t("operator.adminPassword")}</label>
              <PasswordInput id="t-admin_password" name="admin_password" required minLength={10} maxLength={1024} autoComplete="new-password" aria-invalid={fields.admin_password ? true : undefined} />
              {fields.admin_password && <span className="field-error">{fields.admin_password}</span>}
            </div>
          </>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t("form.cancel")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? t("operator.creating") : tenant ? t("form.save") : t("operator.create")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
