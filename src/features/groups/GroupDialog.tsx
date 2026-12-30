"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff } from "@/lib/api";
import type { Group } from "@/lib/types";
import { useCan } from "@/lib/can";
import { ruleText, useI18n } from "@/i18n/provider";
import { Dialog } from "@/components/ui/Dialog/Dialog";

type Visibility = "tenant" | "group" | "unit";

const HELP = {
  tenant: "groups.visibilityTenantHelp",
  group: "groups.visibilityGroupHelp",
  unit: "groups.visibilityUnitHelp",
} as const;

// Creates a group, or edits one when `group` is given. A group has no permissions until you grant some.
export function GroupDialog({
  open,
  group,
  others,
  myRank,
  onClose,
  onSaved,
}: {
  open: boolean;
  group: Group | null;
  // The groups the user can see, to show the ladder of levels; and the level of the user (null: not known).
  others: Group[];
  myRank: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, errorText } = useI18n();
  const can = useCan();
  // Only users who decide permissions see the whole tenant; a superior adds groups that show the own unit and below.
  const canTenant = can("GET", "rbac/endpoints");
  // A superior (cannot decide permissions) manages groups below the own level only; whoever sees the whole tenant
  // is not limited, but still needs to know where the new group sits in the ladder.
  const limit = !canTenant && myRank && myRank > 0 ? myRank - 1 : 1000;
  const ladder = others
    .filter((g) => g.group_id !== group?.group_id && (g.default_rank ?? 0) > 0)
    .sort((a, b) => (b.default_rank ?? 0) - (a.default_rank ?? 0));
  const ladderText = ladder.map((g) => `${g.name} ${g.default_rank}`).join(" · ");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<Visibility>(group?.user_visibility ?? (canTenant ? "tenant" : "unit"));

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const rank = Number(f.get("default_rank") ?? 0);
    if (rank > limit) {
      setFields({ default_rank: t("groups.levelTooHigh", { n: limit }) });
      return;
    }
    const payload = {
      name: String(f.get("name") ?? "").trim(),
      description: String(f.get("description") ?? "").trim(),
      user_visibility: visibility,
      default_rank: rank,
    };

    setPending(true);
    setError(null);
    setFields({});
    try {
      if (group) await bff(`groups/${group.group_id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await bff("groups", { method: "POST", body: JSON.stringify(payload) });
      onSaved();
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

  return (
    <Dialog open={open} onClose={onClose} title={group ? t("groups.editTitle") : t("groups.addTitle")}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="group-name">{t("groups.name")}</label>
          <input
            id="group-name"
            name="name"
            className="input"
            defaultValue={group?.name ?? ""}
            maxLength={100}
            required
            autoComplete="off"
            aria-invalid={fields.name ? true : undefined}
            aria-describedby={fields.name ? "group-name-err" : undefined}
          />
          {fields.name && (
            <span id="group-name-err" className="field-error">
              {fields.name}
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="group-description">{t("groups.description")}</label>
          <input
            id="group-description"
            name="description"
            className="input"
            defaultValue={group?.description ?? ""}
            maxLength={500}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="group-visibility">{t("groups.visibility")}</label>
          <select
            id="group-visibility"
            name="user_visibility"
            className="select"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value === "group" || e.target.value === "unit" ? e.target.value : "tenant")}
          >
            {canTenant && <option value="tenant">{t("groups.visibilityTenant")}</option>}
            <option value="group">{t("groups.visibilityGroup")}</option>
            <option value="unit">{t("groups.visibilityUnit")}</option>
          </select>
          <span className="muted">{t(HELP[visibility])}</span>
        </div>
        <div className="field">
          <label htmlFor="group-default-rank">{t("groups.defaultRank")}</label>
          <input
            id="group-default-rank"
            name="default_rank"
            type="number"
            className="input"
            min={0}
            max={limit}
            step={1}
            defaultValue={group ? (group.default_rank ?? 0) : ""}
            required
            aria-invalid={fields.default_rank ? true : undefined}
            aria-describedby="group-default-rank-help"
          />
          <span id="group-default-rank-help" className={fields.default_rank ? "field-error" : "muted"}>
            {fields.default_rank ?? t("groups.defaultRankHelp")}
          </span>
          <span className="muted">
            {limit < 1000 ? t("groups.levelLimit", { n: myRank ?? 0, max: limit }) : ladder.length > 0 ? t("groups.levelTop", { n: ladder[0]?.default_rank ?? 0 }) : ""}
          </span>
          {ladderText && <span className="muted">{t("groups.levelLadder", { list: ladderText })}</span>}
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
