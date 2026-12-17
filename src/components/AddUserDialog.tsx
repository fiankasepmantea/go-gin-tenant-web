"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff } from "@/lib/api";
import type { Group, Unit } from "@/lib/types";
import { ruleText, useI18n } from "@/i18n/provider";
import { Dialog } from "./Dialog";
import { PasswordInput } from "./PasswordInput";

export function AddUserDialog({
  open,
  groups,
  units,
  onClose,
  onCreated,
}: {
  open: boolean;
  groups: Group[];
  units: Unit[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t, errorText } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const groupId = String(f.get("group_id") ?? "");
    const payload: Record<string, unknown> = {
      username: String(f.get("username") ?? "").trim(),
      email: String(f.get("email") ?? "").trim(),
      name: String(f.get("name") ?? "").trim(),
      password: String(f.get("password") ?? ""),
      is_active: f.get("is_active") === "on",
    };
    if (groupId) payload.group_id = groupId;
    // Left out when no unit is chosen: a user who creates users in a unit gets the own unit by default.
    const extra = f.getAll("extra_group_ids").map(String);
    if (extra.length > 0) payload.extra_group_ids = extra;
    const unitId = String(f.get("unit_id") ?? "");
    if (unitId) payload.unit_id = unitId;
    payload.group_rank = Number(f.get("group_rank") ?? 0);

    setPending(true);
    setError(null);
    setFields({});
    try {
      await bff("users", { method: "POST", body: JSON.stringify(payload) });
      onCreated();
      onClose();
    } catch (err) {
      setError(errorText(err));
      if (err instanceof ApiError) {
        const next: Record<string, string> = {};
        for (const d of err.details) next[d.field] = ruleText(t, d.rule);
        setFields(next);
      }
    } finally {
      setPending(false);
    }
  }

  const text = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => {
    const { type, ...rest } = props;
    const common = {
      id: `add-${name}`,
      name,
      required: true,
      "aria-invalid": fields[name] ? true : undefined,
      "aria-describedby": fields[name] ? `add-${name}-err` : undefined,
      ...rest,
    };
    return (
      <div className="field">
        <label htmlFor={`add-${name}`}>{label}</label>
        {type === "password" ? <PasswordInput {...common} /> : <input className="input" type={type} {...common} />}
        {fields[name] && (
          <span id={`add-${name}-err`} className="field-error">
            {fields[name]}
          </span>
        )}
      </div>
    );
  };

  return (
    <Dialog open={open} onClose={onClose} title={t("users.add")}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {text("name", t("users.name"), { maxLength: 100, autoComplete: "off" })}
        {text("username", t("form.username"), { minLength: 3, maxLength: 64, autoCapitalize: "none", autoComplete: "off" })}
        {text("email", t("users.email"), { type: "email", maxLength: 254, autoComplete: "off" })}
        {text("password", t("form.password"), { type: "password", minLength: 10, maxLength: 1024, autoComplete: "new-password" })}
        <div className="field">
          <label htmlFor="add-group">{t("form.group")}</label>
          <select id="add-group" name="group_id" className="select" defaultValue="">
            <option value="">{t("users.noGroup")}</option>
            {groups.map((g) => (
              <option key={g.group_id} value={g.group_id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        {groups.length > 1 && (
          <fieldset className="field">
            <legend>{t("users.extraGroups")}</legend>
            {groups.map((g) => (
              <label key={g.group_id} className="check">
                <input type="checkbox" name="extra_group_ids" value={g.group_id} />
                {g.name}
              </label>
            ))}
            <span className="muted">{t("users.extraGroupsHelp")}</span>
          </fieldset>
        )}
        {units.length > 0 && (
          <div className="field">
            <label htmlFor="add-unit">{t("form.unit")}</label>
            <select id="add-unit" name="unit_id" className="select" defaultValue="">
              <option value="">{t("users.noUnit")}</option>
              {units.map((u) => (
                <option key={u.unit_id} value={u.unit_id}>
                  {u.code} · {u.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="add-rank">{t("users.rank")}</label>
          <input
            id="add-rank"
            name="group_rank"
            type="number"
            className="input"
            min={0}
            max={1000}
            step={1}
            defaultValue={0}
            required
            aria-describedby="add-rank-help"
          />
          <span id="add-rank-help" className="muted">
            {t("users.rankHelp")}
          </span>
        </div>
        <label className="check">
          <input type="checkbox" name="is_active" defaultChecked />
          {t("form.isActive")}
        </label>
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
