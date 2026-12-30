"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff } from "@/lib/api";
import type { Unit } from "@/lib/types";
import { ruleText, useI18n } from "@/i18n/provider";
import { Dialog } from "@/components/ui/Dialog/Dialog";

// Creates a unit, or changes one when `unit` is given. The code builds the tree: changing it also changes the code of
// every unit below (the backend does that in one step), so the help says so.
export function UnitDialog({
  open,
  unit,
  onClose,
  onSaved,
}: {
  open: boolean;
  unit: Unit | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, errorText } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();

    setPending(true);
    setError(null);
    setFields({});
    try {
      const code = String(f.get("code") ?? "").trim();
      if (unit) {
        // The code is sent only when it changed.
        const body: Record<string, string> = { name };
        if (code !== unit.code) body.code = code;
        await bff(`units/${unit.unit_id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await bff("units", { method: "POST", body: JSON.stringify({ code, name }) });
      }
      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(t("units.codeTaken"));
      } else if (err instanceof ApiError && unit && err.status === 400 && err.details.length === 0) {
        setError(t("units.codeRelated"));
      } else {
        setError(errorText(err));
      }
      if (err instanceof ApiError) {
        const next: Record<string, string> = {};
        for (const d of err.details) next[d.field] = ruleText(t, d.rule);
        setFields(next);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={unit ? t("units.editTitle") : t("units.addTitle")}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="unit-code">{t("units.code")}</label>
          <input
            id="unit-code"
            name="code"
            className="input mono"
            defaultValue={unit?.code ?? ""}
            inputMode="numeric"
            pattern="[0-9]{1,30}"
            maxLength={30}
            required
            autoComplete="off"
            aria-invalid={fields.code ? true : undefined}
            aria-describedby="unit-code-help"
          />
          <span id="unit-code-help" className={fields.code ? "field-error" : "muted"}>
            {fields.code ?? (unit ? t("units.codeEditHelp") : t("units.codeHelp"))}
          </span>
        </div>
        <div className="field">
          <label htmlFor="unit-name">{t("units.name")}</label>
          <input
            id="unit-name"
            name="name"
            className="input"
            defaultValue={unit?.name ?? ""}
            maxLength={150}
            required
            autoComplete="off"
            aria-invalid={fields.name ? true : undefined}
          />
          {fields.name && <span className="field-error">{fields.name}</span>}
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
