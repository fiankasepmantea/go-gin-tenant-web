"use client";

import { useEffect, useState } from "react";
import { bff } from "@/lib/api";
import type { Envelope, Transfer, User } from "@/lib/types";
import { useI18n } from "@/i18n/provider";
import { Dialog } from "./Dialog";

// "12345 · Polres Bandung", or the dash for none.
function unitText(code: string | null, name: string | null, none: string): string {
  if (!code && !name) return none;
  return [code, name].filter(Boolean).join(" · ");
}

// The history of the moves of one user between units and groups, newest first.
export function TransfersDialog({ open, user, onClose }: { open: boolean; user: User; onClose: () => void }) {
  const { t, lang, errorText } = useI18n();
  const [rows, setRows] = useState<Transfer[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    bff<Envelope<Transfer[]>>(`users/${user.user_id}/transfers`, { signal: ctl.signal })
      .then((r) => setRows(r.data ?? []))
      .catch((err: unknown) => {
        if (!ctl.signal.aborted) setError(errorText(err));
      });
    return () => ctl.abort();
    // errorText changes with the language; a language switch must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.user_id]);

  const fmt = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", { dateStyle: "medium", timeStyle: "short" });
  const none = t("transfers.none");

  return (
    <Dialog open={open} onClose={onClose} title={t("transfers.title", { name: user.name })}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {!error && rows === null && <p className="muted">{t("users.loading")}</p>}
        {rows !== null && rows.length === 0 && <p className="muted">{t("transfers.empty")}</p>}
        {rows !== null && rows.length > 0 && (
          <ol className="timeline">
            {rows.map((r) => {
              const unitMoved = r.from_unit_code !== r.to_unit_code;
              const groupMoved = r.from_group_name !== r.to_group_name;
              return (
                <li key={r.user_transfer_id}>
                  <time dateTime={r.created_at}>{fmt.format(new Date(r.created_at))}</time>
                  {unitMoved && (
                    <p>
                      <span className="muted">{t("transfers.unit")}: </span>
                      {unitText(r.from_unit_code, r.from_unit_name, none)} → <strong>{unitText(r.to_unit_code, r.to_unit_name, none)}</strong>
                    </p>
                  )}
                  {groupMoved && (
                    <p>
                      <span className="muted">{t("transfers.group")}: </span>
                      {r.from_group_name ?? none} → <strong>{r.to_group_name ?? none}</strong>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t("form.close")}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
