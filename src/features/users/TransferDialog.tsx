"use client";

import { useState, type FormEvent } from "react";
import { bff } from "@/lib/api";
import type { Group, Unit, User } from "@/lib/types";
import { groupsBelow } from "@/lib/levels";
import { userChangeError } from "@/lib/userErrors";
import { useI18n } from "@/i18n/provider";
import { Dialog } from "@/components/ui/Dialog/Dialog";

// Mutasi: moves a user to another unit (and, when the user may, to another group). The level and the position stay;
// the history records the move. limit is the level below which the signed-in user chooses (null: no limit).
export function TransferDialog({
  open,
  user,
  groups,
  units,
  limit,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: User;
  groups: Group[];
  units: Unit[];
  limit: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, errorText } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unitId, setUnitId] = useState(user.unit_id ?? "");
  const [groupId, setGroupId] = useState(user.group_id ?? "");

  const selectable = groupsBelow(groups, limit);
  // The group the user has now stays visible even when it is not one to choose from (the form shows the truth).
  const currentGroupMissing = !!user.group_id && !selectable.some((g) => g.group_id === user.group_id);
  const currentUnitMissing = !!user.unit_id && !units.some((u) => u.unit_id === user.unit_id);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload: Record<string, string> = {};
    if (unitId !== (user.unit_id ?? "")) payload.unit_id = unitId;
    if (groupId !== (user.group_id ?? "")) payload.group_id = groupId;
    if (Object.keys(payload).length === 0) {
      setError(t("users.transferNothing"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      await bff(`users/${user.user_id}/transfer`, { method: "POST", body: JSON.stringify(payload) });
      onSaved();
      onClose();
    } catch (err) {
      setError(userChangeError(err, t, errorText, user.position_name));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("users.transferTitle", { name: user.name })}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <p className="muted">{t("users.transferHelp")}</p>
        <div className="field">
          <label htmlFor="tr-unit">{t("users.unit")}</label>
          <select id="tr-unit" className="select" value={unitId} required onChange={(e) => setUnitId(e.target.value)}>
            {currentUnitMissing && (
              <option value={user.unit_id ?? ""} disabled>
                {user.unit_name ?? user.unit_id}
              </option>
            )}
            {!user.unit_id && (
              <option value="" disabled>
                {t("users.chooseUnit")}
              </option>
            )}
            {units.map((u) => (
              <option key={u.unit_id} value={u.unit_id}>
                {u.name} ({u.code})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tr-group">{t("users.group")}</label>
          <select id="tr-group" className="select" value={groupId} required onChange={(e) => setGroupId(e.target.value)}>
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
            {selectable.map((g) => (
              <option key={g.group_id} value={g.group_id}>
                {g.name}
              </option>
            ))}
          </select>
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
