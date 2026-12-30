"use client";

import { useState, type FormEvent } from "react";
import { ApiError, bff, removeAvatar, uploadAvatar } from "@/lib/api";
import type { Group, User } from "@/lib/types";
import { useCan } from "@/lib/can";
import { ruleText, useI18n } from "@/i18n/provider";
import { AvatarField } from "@/components/ui/AvatarField/AvatarField";
import { Dialog } from "@/components/ui/Dialog/Dialog";

// Name, email, picture and extra groups. Username and password are not changed here: the username is the identity,
// and the password has its own endpoint (POST /users/:id/password). The unit, the group, the position and the level
// have their own actions (Transfer, Promote, Demote), so each change is recorded in the history for what it is.
export function EditUserDialog({
  open,
  user,
  groups,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: User;
  groups: Group[];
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
  // The extra groups are behind a switch; it starts on when the user has some.
  const [extraOpen, setExtraOpen] = useState((user.extra_groups ?? []).length > 0);
  const primary = user.group_id ?? "";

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

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const payload: Record<string, string | string[]> = {
      name: String(f.get("name") ?? "").trim(),
      email: String(f.get("email") ?? "").trim(),
      phone: String(f.get("phone") ?? "").trim(), // empty removes the number
    };
    // The extra groups are sent only when every one of them is in the list the picker shows.
    const current = user.extra_groups ?? [];
    const canPickExtra = current.every((x) => groups.some((g) => g.group_id === x.group_id));
    if (canExtra && canPickExtra && groups.length > 1) payload.extra_group_ids = extraOpen ? f.getAll("extra_group_ids").map(String) : [];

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
          <label htmlFor="edit-phone">{t("users.phone")}</label>
          <input id="edit-phone" name="phone" type="tel" className="input" defaultValue={user.phone ?? ""} maxLength={32} autoComplete="off" placeholder="0812…" aria-invalid={fields.phone ? true : undefined} aria-describedby={fields.phone ? "edit-phone-err" : "edit-phone-help"} />
          {fields.phone ? (
            <span id="edit-phone-err" className="field-error">
              {fields.phone}
            </span>
          ) : (
            <span id="edit-phone-help" className="muted">
              {t("users.phoneHelp")}
            </span>
          )}
        </div>
        {canExtra && groups.length > 1 && (
          <div className="field">
            <label className="check">
              <input type="checkbox" checked={extraOpen} onChange={(e) => setExtraOpen(e.target.checked)} />
              {t("users.extraToggle")}
            </label>
            {extraOpen && (
              <fieldset className="field">
                <legend>{t("users.extraGroups")}</legend>
                {groups
                  .filter((g) => g.group_id !== primary) // the main group is not an extra one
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
