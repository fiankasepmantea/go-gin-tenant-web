"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff, removeAvatar, uploadAvatar } from "@/lib/api";
import type { Group, Position, Unit, User } from "@/lib/types";
import { useCan } from "@/lib/can";
import { ruleText, useI18n } from "@/i18n/provider";
import { AvatarField } from "./AvatarField";
import { Dialog } from "./Dialog";

// Name, email and group. Username and password are not changed here: the username is the identity, and the
// password has its own endpoint (POST /users/:id/password).
export function EditUserDialog({
  open,
  user,
  groups,
  units,
  positions,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: User;
  groups: Group[];
  units: Unit[];
  positions: Position[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, errorText } = useI18n();
  // More groups mean more permissions: only the users who decide permissions hand them out.
  const canExtra = useCan()("GET", "rbac/endpoints");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [avatar, setAvatar] = useState<string | null | undefined>(user.avatar_file_id);
  const [avatarBusy, setAvatarBusy] = useState(false);
  // Moving the user to another group offers the level of that group, unless the level was changed by hand.
  const [rank, setRank] = useState(user.group_rank ?? 0);
  const [rankTouched, setRankTouched] = useState(false);

  // The group chosen now: it is not offered again as an extra one.
  const [primary, setPrimary] = useState(user.group_id ?? "");
  // The extra groups are behind a switch; it starts on when the user has some.
  const [extraOpen, setExtraOpen] = useState((user.extra_groups ?? []).length > 0);

  // The position of the user; another one offers its level, unless the level was changed by hand.
  const [positionId, setPositionId] = useState(user.position_id ?? "");
  const canPickPosition = positions.length > 0 && (!user.position_id || positions.some((p) => p.position_id === user.position_id));

  function pickPosition(id: string) {
    setPositionId(id);
    const level = positions.find((p) => p.position_id === id)?.level;
    if (!rankTouched && level !== undefined) setRank(level);
  }

  function pickGroup(id: string) {
    setPrimary(id);
    if (rankTouched || id === (user.group_id ?? "")) return;
    setRank(groups.find((g) => g.group_id === id)?.default_rank ?? 0);
  }

  // The picture is saved at once (it is its own request), the rest of the form with the Save button.
  async function changePicture(job: () => Promise<void>, next: string | null) {
    setAvatarBusy(true);
    setError(null);
    try {
      await job();
      setAvatar(next);
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setAvatarBusy(false);
    }
  }
  // Without permission to read the groups (or the units) the picker cannot list them, so the current value is shown
  // read-only instead of an empty "No group". The request leaves it out then (see onSubmit), so it stays as it is.
  const groupLocked = !!user.group_id && !groups.some((g) => g.group_id === user.group_id);
  const unitLocked = !!user.unit_id && !units.some((u) => u.unit_id === user.unit_id);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    // The picker can only show the group of the user when the signed-in user may read the groups. Without that, the
    // group is left out of the request (it stays as it is) instead of being sent as "" (which removes it).
    const canPickGroup = !user.group_id || groups.some((g) => g.group_id === user.group_id);
    const payload: Record<string, string | number | string[]> = {
      name: String(f.get("name") ?? "").trim(),
      email: String(f.get("email") ?? "").trim(),
    };
    // The level goes with the request only when it differs from what the user has: a position sets it by itself, and
    // sending the old value back would undo that.
    const sentRank = Number(f.get("group_rank") ?? 0);
    if (rankTouched || sentRank !== (user.group_rank ?? 0)) payload.group_rank = sentRank;
    if (canPickPosition) payload.position_id = String(f.get("position_id") ?? ""); // "" removes the position
    // Same for the unit: without the list of units (no permission to read them) the unit stays as it is.
    const canPickUnit = units.length > 0 && (!user.unit_id || units.some((u) => u.unit_id === user.unit_id));
    if (canPickUnit) payload.unit_id = String(f.get("unit_id") ?? ""); // "" removes the user from the unit
    // Same for the extra groups: they are sent only when every one of them is in the list the picker shows.
    const current = user.extra_groups ?? [];
    const canPickExtra = current.every((x) => groups.some((g) => g.group_id === x.group_id));
    if (canExtra && canPickExtra && groups.length > 1) payload.extra_group_ids = extraOpen ? f.getAll("extra_group_ids").map(String) : [];
    if (canPickGroup) payload.group_id = String(f.get("group_id") ?? ""); // "" removes the user from the group

    setPending(true);
    setError(null);
    setFields({});
    try {
      await bff(`users/${user.user_id}`, { method: "PATCH", body: JSON.stringify(payload) });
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

  const field = (name: "name" | "email", label: string, type = "text", max = 100) => (
    <div className="field">
      <label htmlFor={`edit-${name}`}>{label}</label>
      <input
        id={`edit-${name}`}
        name={name}
        type={type}
        className="input"
        defaultValue={user[name]}
        maxLength={max}
        required
        autoComplete="off"
        aria-invalid={fields[name] ? true : undefined}
        aria-describedby={fields[name] ? `edit-${name}-err` : undefined}
      />
      {fields[name] && (
        <span id={`edit-${name}-err`} className="field-error">
          {fields[name]}
        </span>
      )}
    </div>
  );

  return (
    <Dialog open={open} onClose={onClose} title={t("users.editTitle")}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <AvatarField
          userId={user.user_id}
          name={user.name}
          current={avatar}
          busy={avatarBusy}
          onChoose={(f) => void changePicture(() => uploadAvatar(user.user_id, f.blob, f.name), "changed")}
          onRemove={() => void changePicture(() => removeAvatar(user.user_id), null)}
        />
        <p className="muted">
          <span className="mono">{user.username}</span>
        </p>
        {field("name", t("users.name"))}
        {field("email", t("users.email"), "email", 254)}
        <div className="field">
          <label htmlFor="edit-group">{t("form.group")}</label>
          {groupLocked ? (
            <select id="edit-group" className="select" disabled value={user.group_id ?? ""}>
              <option value={user.group_id ?? ""}>{user.group_name ?? user.group_id}</option>
            </select>
          ) : (
            <select id="edit-group" name="group_id" className="select" defaultValue={user.group_id ?? ""} onChange={(e) => pickGroup(e.target.value)}>
              <option value="">{t("users.noGroup")}</option>
              {groups.map((g) => (
                <option key={g.group_id} value={g.group_id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>
        {canExtra && groups.length > 1 && (
          <div className="field">
            <label className="check">
              <input type="checkbox" checked={extraOpen} onChange={(e) => setExtraOpen(e.target.checked)} />
              {t("users.extraToggle")}
            </label>
            {extraOpen && (
              <fieldset className="field" key={primary}>
                <legend>{t("users.extraGroups")}</legend>
                {groups
                  .filter((g) => g.group_id !== primary)
                  .map((g) => (
                    <label key={g.group_id} className="check">
                      <input
                        type="checkbox"
                        name="extra_group_ids"
                        value={g.group_id}
                        defaultChecked={(user.extra_groups ?? []).some((x) => x.group_id === g.group_id)}
                      />
                      {g.name}
                    </label>
                  ))}
                <span className="muted">{t("users.extraGroupsHelp")}</span>
              </fieldset>
            )}
          </div>
        )}
        {unitLocked && (
          <div className="field">
            <label htmlFor="edit-unit">{t("form.unit")}</label>
            <select id="edit-unit" className="select" disabled value={user.unit_id ?? ""}>
              <option value={user.unit_id ?? ""}>
                {user.unit_code ? `${user.unit_code} · ` : ""}
                {user.unit_name ?? user.unit_id}
              </option>
            </select>
          </div>
        )}
        {units.length > 0 && !unitLocked && (
          <div className="field">
            <label htmlFor="edit-unit">{t("form.unit")}</label>
            <select id="edit-unit" name="unit_id" className="select" defaultValue={user.unit_id ?? ""}>
              <option value="">{t("users.noUnit")}</option>
              {units.map((u) => (
                <option key={u.unit_id} value={u.unit_id}>
                  {u.code} · {u.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {canPickPosition && (
          <div className="field">
            <label htmlFor="edit-position">{t("users.position")}</label>
            <select
              id="edit-position"
              name="position_id"
              className="select"
              value={positionId}
              onChange={(e) => pickPosition(e.target.value)}
            >
              <option value="">{t("users.noPosition")}</option>
              {positions.map((p) => (
                <option key={p.position_id} value={p.position_id}>
                  {p.name} ({p.level})
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="edit-rank">{t("users.rank")}</label>
          <input
            id="edit-rank"
            name="group_rank"
            type="number"
            className="input"
            min={0}
            max={1000}
            step={1}
            value={rank}
            onChange={(e) => {
              setRank(Number(e.target.value));
              setRankTouched(true);
            }}
            required
            aria-describedby="edit-rank-help"
          />
          <span id="edit-rank-help" className="muted">
            {t("users.rankHelp")}
          </span>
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
