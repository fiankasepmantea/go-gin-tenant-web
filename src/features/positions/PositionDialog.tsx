"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff } from "@/lib/api";
import type { Position } from "@/lib/types";
import { ruleText, useI18n } from "@/i18n/provider";
import { Dialog } from "@/components/ui/Dialog/Dialog";

// Creates a position, or changes one when `position` is given. Changing the level moves everybody who holds it.
export function PositionDialog({
  open,
  position,
  ladder,
  onClose,
  onSaved,
}: {
  open: boolean;
  position: Position | null;
  // The suggested level of a new position: ten above the highest one, so there is room to add jobs in between later.
  ladder: string;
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
    const body = JSON.stringify({
      name: String(f.get("name") ?? "").trim(),
      level: Number(f.get("level") ?? 0),
      description: String(f.get("description") ?? "").trim(),
      max_per_unit: Number(f.get("max_per_unit") || 0),
    });

    setPending(true);
    setError(null);
    setFields({});
    try {
      if (position) await bff(`positions/${position.position_id}`, { method: "PATCH", body });
      else await bff("positions", { method: "POST", body });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError && err.code === "conflict" ? t("positions.nameTaken") : errorText(err));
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
    <Dialog open={open} onClose={onClose} title={position ? t("positions.editTitle") : t("positions.addTitle")}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="pos-name">{t("positions.name")}</label>
          <input
            id="pos-name"
            name="name"
            className="input"
            defaultValue={position?.name ?? ""}
            maxLength={100}
            required
            autoComplete="off"
            aria-invalid={fields.name ? true : undefined}
          />
          {fields.name && <span className="field-error">{fields.name}</span>}
        </div>
        <div className="field">
          <label htmlFor="pos-level">{t("positions.level")}</label>
          <input
            id="pos-level"
            name="level"
            type="number"
            className="input"
            min={0}
            max={1000}
            step={1}
            defaultValue={position?.level ?? ""}
            required
            aria-invalid={fields.level ? true : undefined}
            aria-describedby="pos-level-help"
          />
          <span id="pos-level-help" className={fields.level ? "field-error" : "muted"}>
            {fields.level ?? t("positions.levelHelp")}
          </span>
          {ladder && <span className="muted">{t("positions.levelLadder", { list: ladder })}</span>}
        </div>
        <div className="field">
          <label htmlFor="pos-desc">{t("positions.description")}</label>
          <input
            id="pos-desc"
            name="description"
            className="input"
            defaultValue={position?.description ?? ""}
            maxLength={300}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="position-max">{t("positions.maxLabel")}</label>
          <input
            id="position-max"
            name="max_per_unit"
            type="number"
            inputMode="numeric"
            className="input"
            min={0}
            max={1000}
            defaultValue={position?.max_per_unit ?? 0}
          />
          <span className="muted">{t("positions.maxHelp")}</span>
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
