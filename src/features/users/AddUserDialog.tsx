"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff, uploadAvatar } from "@/lib/api";
import type { Envelope, Group, Position, Unit, User } from "@/lib/types";
import { useCan } from "@/lib/can";
import { groupsBelow, positionsBelow } from "@/lib/levels";
import { userChangeError } from "@/lib/userErrors";
import { ruleText, useI18n } from "@/i18n/provider";
import { AvatarField } from "@/components/ui/AvatarField/AvatarField";
import { Dialog } from "@/components/ui/Dialog/Dialog";
import { PasswordInput } from "@/components/ui/PasswordInput/PasswordInput";

export function AddUserDialog({
  open,
  groups,
  units,
  positions,
  limit,
  onClose,
  onCreated,
}: {
  open: boolean;
  groups: Group[];
  units: Unit[];
  positions: Position[];
  // The level below which the signed-in user chooses groups and positions (null: no limit, see lib/levels).
  limit: number | null;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t, errorText } = useI18n();
  // More groups mean more permissions: only the users who decide permissions hand them out.
  const canExtra = useCan()("GET", "rbac/endpoints");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [picture, setPicture] = useState<{ blob: Blob; name: string } | null>(null);
  // The level starts with the default of the chosen group. The administrator can change it for an exception; once
  // he did, choosing another group no longer overwrites it.
  const [rank, setRank] = useState(0);
  const [groupId, setGroupId] = useState("");
  // The ranks the groups start with, lowest first: it shows where each role sits (the highest is the top).
  const ladder = groups
    .filter((g) => (g.default_rank ?? 0) > 0)
    .sort((x, y) => (x.default_rank ?? 0) - (y.default_rank ?? 0))
    .map((g) => `${g.name} ${g.default_rank}`)
    .join(" · ");
  const [manualRank, setManualRank] = useState(false);
  // The extra groups are hidden behind a switch, like the manual level: most users have one group.
  const [extraOpen, setExtraOpen] = useState(false);
  // With positions the level comes from the position (the master list of jobs); without them, from the group.
  const [positionId, setPositionId] = useState("");
  const position = positions.find((p) => p.position_id === positionId);
  // Only what is below the own level can be given to a new user.
  const pickGroups = groupsBelow(groups, limit);
  const pickPositions = positionsBelow(positions, limit);
  const positionLadder = positions
    .slice()
    .sort((x, y) => x.level - y.level)
    .map((p) => `${p.name} ${p.level}`)
    .join(" · ");

  function levelFor(group: string, pos: string): number {
    return positions.find((p) => p.position_id === pos)?.level ?? groups.find((g) => g.group_id === group)?.default_rank ?? 0;
  }

  function pickGroup(id: string) {
    setGroupId(id);
    if (!manualRank) setRank(levelFor(id, positionId));
  }

  function pickPosition(id: string) {
    setPositionId(id);
    if (!manualRank) setRank(levelFor(groupId, id));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const groupId = String(f.get("group_id") ?? "");
    if (!groupId) {
      setError(t("users.groupRequired"));
      return;
    }
    const payload: Record<string, unknown> = {
      username: String(f.get("username") ?? "").trim(),
      email: String(f.get("email") ?? "").trim(),
      phone: String(f.get("phone") ?? "").trim(),
      name: String(f.get("name") ?? "").trim(),
      password: String(f.get("password") ?? ""),
      is_active: f.get("is_active") === "on",
    };
    payload.group_id = groupId;
    // Left out when no unit is chosen: a user who creates users in a unit gets the own unit by default.
    const extra = f.getAll("extra_group_ids").map(String);
    if (extra.length > 0) payload.extra_group_ids = extra;
    const unitId = String(f.get("unit_id") ?? "");
    if (units.length > 0 && !unitId) {
      setError(t("users.unitRequired"));
      return;
    }
    if (unitId) payload.unit_id = unitId;
    if (pickPositions.length > 0) {
      const positionId = String(f.get("position_id") ?? "");
      if (!positionId) {
        setError(t("users.positionRequired"));
        return;
      }
      payload.position_id = positionId;
    }
    // The level is left to the position (or the group) unless it is set by hand as an exception.
    if (manualRank) payload.group_rank = Number(f.get("group_rank") ?? 0);

    setPending(true);
    setError(null);
    setFields({});
    try {
      const created = await bff<Envelope<User>>("users", { method: "POST", body: JSON.stringify(payload) });
      if (picture) {
        // The user exists now: a picture that fails does not undo that, it is said and can be added by editing.
        try {
          await uploadAvatar(created.data.user_id, picture.blob, picture.name);
        } catch (err) {
          onCreated();
          setError(`${t("avatar.failedAfterCreate")} ${errorText(err)}`);
          setPicture(null);
          return;
        }
      }
      onCreated();
      onClose();
    } catch (err) {
      setError(userChangeError(err, t, errorText, position?.name));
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
        <AvatarField userId="" name="" onChoose={setPicture} />
        {text("name", t("users.name"), { maxLength: 100, autoComplete: "off" })}
        {text("username", t("form.username"), { minLength: 3, maxLength: 64, autoCapitalize: "none", autoComplete: "off" })}
        {text("email", t("users.email"), { type: "email", maxLength: 254, autoComplete: "off" })}
        {text("phone", t("users.phone"), { type: "tel", required: false, maxLength: 32, autoComplete: "off", placeholder: "0812…" })}
        {text("password", t("form.password"), { type: "password", minLength: 10, maxLength: 1024, autoComplete: "new-password" })}
        <div className="field">
          <label htmlFor="add-group">{t("users.group")}</label>
          <select id="add-group" name="group_id" className="select" value={groupId} required onChange={(e) => pickGroup(e.target.value)}>
            <option value="" disabled>
              {t("users.chooseGroup")}
            </option>
            {pickGroups.map((g) => (
              <option key={g.group_id} value={g.group_id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        {canExtra && groups.length > 1 && (
          <div className="field">
            <label className="check">
              <input type="checkbox" checked={extraOpen} onChange={(e) => setExtraOpen(e.target.checked)} />
              {t("users.extraToggle")}
            </label>
            {extraOpen && (
              <fieldset className="field" key={groupId}>
                <legend>{t("users.extraGroups")}</legend>
                {groups
                  .filter((g) => g.group_id !== groupId) // the main group is not an extra one
                  .map((g) => (
                    <label key={g.group_id} className="check">
                      <input type="checkbox" name="extra_group_ids" value={g.group_id} />
                      {g.name}
                    </label>
                  ))}
                <span className="muted">{t("users.extraGroupsHelp")}</span>
              </fieldset>
            )}
          </div>
        )}
        {units.length > 0 && (
          <div className="field">
            <label htmlFor="add-unit">{t("users.unit")}</label>
            <select id="add-unit" name="unit_id" className="select" defaultValue="" required>
              <option value="" disabled>
                {t("users.chooseUnit")}
              </option>
              {units.map((u) => (
                <option key={u.unit_id} value={u.unit_id}>
                  {u.code} · {u.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {pickPositions.length > 0 && (
          <div className="field">
            <label htmlFor="add-position">{t("users.position")}</label>
            <select
              id="add-position"
              name="position_id"
              className="select"
              value={positionId}
              required
              onChange={(e) => pickPosition(e.target.value)}
            >
              <option value="" disabled>
                {t("users.choosePosition")}
              </option>
              {pickPositions.map((p) => (
                <option key={p.position_id} value={p.position_id}>
                  {p.name} ({p.level})
                </option>
              ))}
            </select>
            <span className="muted">{t("users.positionLadder", { list: positionLadder })}</span>
          </div>
        )}
        <div className="field">
          <span id="add-rank-help" className="muted">
            {position
              ? t("users.rankFromPosition", { n: position.level })
              : `${ladder ? `${t("users.rankLadder", { list: ladder })} ` : ""}${
                  groupId ? t("users.rankFromGroup", { n: groups.find((g) => g.group_id === groupId)?.default_rank ?? 0 }) : t("users.rankPickGroup")
                }`}
          </span>
          <label className="check">
            <input type="checkbox" checked={manualRank} disabled={!groupId} onChange={(e) => setManualRank(e.target.checked)} />
            {t("users.rankManual")}
          </label>
          {manualRank && (
            <>
              <label htmlFor="add-rank">{t("users.rank")}</label>
              <input
                id="add-rank"
                name="group_rank"
                type="number"
                className="input"
                min={0}
                max={1000}
                step={1}
                value={rank}
                onChange={(e) => setRank(Number(e.target.value))}
                required
                aria-describedby="add-rank-help"
              />
            </>
          )}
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
