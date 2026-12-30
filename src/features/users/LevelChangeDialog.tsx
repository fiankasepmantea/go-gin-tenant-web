"use client";

import { useState, type FormEvent } from "react";
import { bff } from "@/lib/api";
import type { Group, Position, User } from "@/lib/types";
import { groupsBelow, positionsBelow } from "@/lib/levels";
import { userChangeError } from "@/lib/userErrors";
import { useI18n } from "@/i18n/provider";
import { Dialog } from "@/components/ui/Dialog/Dialog";

// Naik jabatan (promote) and Turun jabatan (demote): a new position whose level is above, or below, the level the
// user has now. The level of the user follows the position. The group whose default level equals the level of the
// position is chosen for you; change it if needed. The backend decides what is allowed; the direction is checked
// here so the message is clear. limit is the level below which the signed-in user chooses (null: no limit).
export function LevelChangeDialog({
  open,
  user,
  direction,
  groups,
  positions,
  limit,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: User;
  direction: "promote" | "demote";
  groups: Group[];
  positions: Position[];
  limit: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, errorText } = useI18n();
  const current = user.group_rank ?? 0;
  const up = direction === "promote";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [positionId, setPositionId] = useState("");
  const [groupId, setGroupId] = useState(user.group_id ?? "");

  const options = positionsBelow(positions, limit).filter((p) => (up ? p.level > current : p.level < current));
  const selectable = groupsBelow(groups, limit);
  // The groups on the same side of the current level, plus the group the user has now (it stays when nothing fits).
  const groupOptions = selectable.filter(
    (g) => g.group_id === user.group_id || (up ? (g.default_rank ?? 0) > current : (g.default_rank ?? 0) < current),
  );
  const currentGroupMissing = !!user.group_id && !groupOptions.some((g) => g.group_id === user.group_id);

  function pickPosition(id: string) {
    setPositionId(id);
    const level = positions.find((p) => p.position_id === id)?.level;
    const match = groupOptions.find((g) => g.default_rank === level);
    if (match) setGroupId(match.group_id);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const chosen = positions.find((p) => p.position_id === positionId);
    if (!chosen) return;
    if (up && chosen.level <= current) {
      setError(t("users.promoteNotHigher", { n: current }));
      return;
    }
    if (!up && chosen.level >= current) {
      setError(t("users.demoteNotLower", { n: current }));
      return;
    }
    // Only what changes goes with the request. The level is not sent: it follows the position.
    const payload: Record<string, string> = { position_id: positionId };
    if (groupId !== (user.group_id ?? "")) payload.group_id = groupId;

    setPending(true);
    setError(null);
    try {
      await bff(`users/${user.user_id}/${up ? "promote" : "demote"}`, { method: "POST", body: JSON.stringify(payload) });
      onSaved();
      onClose();
    } catch (err) {
      setError(userChangeError(err, t, errorText, chosen.name));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={t(up ? "users.promoteTitle" : "users.demoteTitle", { name: user.name })}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <p className="muted">
          {t("users.currentLevel", { n: current })}
          {user.position_name ? ` · ${user.position_name}` : ""}
        </p>
        <p className="muted">{t(up ? "users.promoteHelp" : "users.demoteHelp", { n: current })}</p>
        {options.length === 0 ? (
          <p className="alert" role="status">
            {t(up ? "users.noPositionAbove" : "users.noPositionBelow", { n: current })}
          </p>
        ) : (
          <>
            <div className="field">
              <label htmlFor="lv-position">{t("users.position")}</label>
              <select id="lv-position" className="select" value={positionId} required onChange={(e) => pickPosition(e.target.value)}>
                <option value="" disabled>
                  {t("users.choosePosition")}
                </option>
                {options.map((p) => (
                  <option key={p.position_id} value={p.position_id}>
                    {p.name} ({p.level})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="lv-group">{t("users.group")}</label>
              <select id="lv-group" className="select" value={groupId} required onChange={(e) => setGroupId(e.target.value)}>
                {currentGroupMissing && (
                  <option value={user.group_id ?? ""} disabled>
                    {user.group_name ?? user.group_id}
                  </option>
                )}
                {!user.group_id && (
                  <option value="" disabled>
                    {t("users.chooseGroup")}
                  </option>
                )}
                {groupOptions.map((g) => (
                  <option key={g.group_id} value={g.group_id}>
                    {g.name} ({g.default_rank ?? 0})
                  </option>
                ))}
              </select>
              <span className="muted">{t("users.groupMatchHelp")}</span>
            </div>
          </>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t("form.cancel")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending || options.length === 0}>
            {pending ? t("form.saving") : t("form.save")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
