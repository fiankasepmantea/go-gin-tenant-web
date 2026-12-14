"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff } from "@/lib/api";
import type { Unit } from "@/lib/types";
import { ruleText, useI18n } from "@/i18n/provider";
import { Dialog } from "./Dialog";

// Creates a unit, or renames one when `unit` is given. The code builds the tree, so it is set once and never changes.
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
      if (unit) await bff(`units/${unit.unit_id}`, { method: "PATCH", body: JSON.stringify({ name }) });
      else await bff("units", { method: "POST", body: JSON.stringify({ code: String(f.get("code") ?? "").trim(), name }) });
      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === "conflict") {
        setError(t("units.codeTaken"));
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
            readOnly={Boolean(unit)}
            autoComplete="off"
            aria-invalid={fields.code ? true : undefined}
            aria-describedby="unit-code-help"
          />
          <span id="unit-code-help" className={fields.code ? "field-error" : "muted"}>
            {fields.code ?? t("units.codeHelp")}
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
