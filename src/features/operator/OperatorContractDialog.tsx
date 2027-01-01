"use client";

import { useState, type FormEvent } from "react";
import { ApiError, operatorApi } from "@/lib/api";
import type { OperatorTenant } from "@/lib/operator";
import { ruleText, useI18n } from "@/i18n/provider";
import { Dialog } from "@/components/ui/Dialog/Dialog";

// Sets the contract of a tenant. An empty date clears it; a tenant without an end date never expires.
export function OperatorContractDialog({ tenant, onClose, onSaved }: { tenant: OperatorTenant; onClose: () => void; onSaved: () => void }) {
  const { t, errorText } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const amount = String(f.get("amount") ?? "").trim();
    const body = JSON.stringify({
      amount: amount === "" ? undefined : Number(amount), // left out: the stored amount is kept
      starts_on: String(f.get("starts_on") ?? ""),
      ends_on: String(f.get("ends_on") ?? ""),
      grace_days: Number(f.get("grace_days") ?? 0),
      note: String(f.get("note") ?? ""),
    });
    setPending(true);
    setError(null);
    setFields({});
    try {
      await operatorApi(`tenants/${tenant.code}/contract`, { method: "PUT", body });
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
      if (err instanceof ApiError) {
        const next: Record<string, string> = {};
        for (const d of err.details) next[d.field] = ruleText(t, d.rule);
        setFields(next);
      }
      setPending(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={t("operator.contractTitle", { name: tenant.name })}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="c-start">{t("operator.starts")}</label>
          <input id="c-start" name="starts_on" type="date" className="input" defaultValue={tenant.contract_starts_on ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="c-end">{t("operator.ends")}</label>
          <input id="c-end" name="ends_on" type="date" className="input" defaultValue={tenant.contract_ends_on ?? ""} aria-describedby="c-end-help" />
          <span id="c-end-help" className="muted">
            {t("operator.endsHelp")}
          </span>
        </div>
        <div className="field">
          <label htmlFor="c-grace">{t("operator.grace")}</label>
          <input id="c-grace" name="grace_days" type="number" className="input" min={0} max={365} step={1} defaultValue={tenant.grace_days} required />
          <span className="muted">{t("operator.graceHelp")}</span>
        </div>
        <div className="field">
          <label htmlFor="c-amount">{t("operator.amount")}</label>
          <input id="c-amount" name="amount" type="number" className="input mono" min={0} step={1} defaultValue={tenant.contract_amount ?? ""} aria-invalid={fields.amount ? true : undefined} />
          {fields.amount && <span className="field-error">{fields.amount}</span>}
        </div>
        <div className="field">
          <label htmlFor="c-note">{t("operator.note")}</label>
          <input id="c-note" name="note" className="input" maxLength={1000} defaultValue={tenant.contract_note ?? ""} autoComplete="off" />
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t("form.cancel")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? t("form.saving") : t("form.save")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
