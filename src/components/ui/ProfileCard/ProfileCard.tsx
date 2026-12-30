"use client";

import { useCallback, useEffect, useState } from "react";
import { bff, removeAvatar, uploadAvatar } from "@/lib/api";
import type { Envelope, User } from "@/lib/types";
import { useI18n } from "@/i18n/provider";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { AvatarField } from "@/components/ui/AvatarField/AvatarField";
import styles from "./ProfileCard.module.css";

const CHANGED = "tc:profile-changed";

// Who is signed in: GET /auth/profile (no permission needed). Shared by the sidebar and the account page.
function useProfile(): { user: User | null; reload: () => void } {
  const [user, setUser] = useState<User | null>(null);
  const reload = useCallback(() => {
    bff<Envelope<User>>("auth/profile")
      .then((r) => setUser(r.data))
      .catch(() => undefined); // the console works without the card
  }, []);
  useEffect(() => {
    reload();
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, [reload]);
  return { user, reload };
}

// "Polres Bandung · Level 30" style summary of the user.
function useSummary(user: User | null): string {
  const { t } = useI18n();
  if (!user) return "";
  const parts: string[] = [];
  if (user.group_name) parts.push(user.group_name);
  if (user.unit_name) parts.push(user.unit_name);
  if ((user.group_rank ?? 0) > 0) parts.push(`${t("users.rankShort")} ${user.group_rank}`);
  return parts.join(" · ");
}

// Compact card at the top of the sidebar (the top bar on a phone).
export function ProfileChip() {
  const { user } = useProfile();
  const summary = useSummary(user);
  if (!user) return null;
  return (
    <div className={styles["profile-chip"]}>
      <Avatar userId={user.user_id} name={user.name} fileId={user.avatar_file_id} size="sm" />
      <div className={styles["profile-chip-text"]}>
        <strong>{user.name}</strong>
        {summary && <span className="muted">{summary}</span>}
      </div>
    </div>
  );
}

// Large card at the top of the account page: picture (changeable), name, username, group, unit and level.
export function ProfileHero() {
  const { t, errorText } = useI18n();
  const { user } = useProfile();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await job();
      window.dispatchEvent(new Event(CHANGED));
    } catch (err) {
      setError(errorText(err)); // without the permission to change users the API says so
    } finally {
      setBusy(false);
    }
  }

  if (!user) return null;
  const rows: [string, string][] = [
    [t("form.username"), user.username],
    [t("users.email"), user.email],
    [t("form.group"), user.group_name ?? t("users.noGroup")],
    [t("form.unit"), user.unit_name ? `${user.unit_code ?? ""} ${user.unit_name}`.trim() : t("users.noUnit")],
    [t("users.rankShort"), String(user.group_rank ?? 0)],
  ];
  return (
    <section className={styles["profile-hero"]} aria-label={t("profile.title")}>
      <AvatarField
        userId={user.user_id}
        name={user.name}
        current={user.avatar_file_id}
        busy={busy}
        onChoose={(f) => void run(() => uploadAvatar(user.user_id, f.blob, f.name))}
        onRemove={() => void run(() => removeAvatar(user.user_id))}
      />
      <div className={styles["profile-hero-body"]}>
        <h2>{user.name}</h2>
        <dl className={styles["profile-facts"]}>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
      </div>
    </section>
  );
}
