"use client";

import { useEffect, useState } from "react";
import { bff } from "@/lib/api";
import type { Envelope, Transfer, TransferKind, User } from "@/lib/types";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { Dialog } from "@/components/ui/Dialog/Dialog";
import styles from "./TransfersDialog.module.css";

// "Polres Bandung (12345)": the name first and the code in brackets, or the word for none.
function unitText(code: string | null, name: string | null, none: string): string {
  if (!code && !name) return none;
  if (name && code) return `${name} (${code})`;
  return name ?? code ?? none;
}

// "Kapolsek (50)": the name of the position with its level, or the word for none.
function positionText(name: string | null | undefined, rank: number | null | undefined, none: string): string {
  if (!name && rank == null) return none;
  return rank == null ? (name ?? none) : `${name ?? none} (${rank})`;
}

// The history of one user: moves between units and groups, promotions, demotions and position changes, newest first.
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
  const kindLabel: Record<TransferKind, MessageKey> = {
    transfer: "transfers.kindTransfer",
    promotion: "transfers.kindPromotion",
    demotion: "transfers.kindDemotion",
    position: "transfers.kindPosition",
  };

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
          <ol className={styles["timeline"]}>
            {rows.map((r) => {
              const unitMoved = r.from_unit_code !== r.to_unit_code;
              const groupMoved = r.from_group_name !== r.to_group_name;
              const positionMoved = (r.from_position_name ?? null) !== (r.to_position_name ?? null) || (r.from_rank ?? null) !== (r.to_rank ?? null);
              // An older API sends no kind: a row then is a move.
              const kind: TransferKind = r.kind ?? "transfer";
              return (
                <li key={r.user_transfer_id}>
                  <p>
                    <span className="badge">{t(kindLabel[kind])}</span>{" "}
                    <time dateTime={r.created_at}>{fmt.format(new Date(r.created_at))}</time>
                    {r.changed_by_name ? <span className="muted"> · {t("transfers.by", { name: r.changed_by_name })}</span> : null}
                  </p>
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
                  {positionMoved && (
                    <p>
                      <span className="muted">{t("transfers.position")}: </span>
                      {positionText(r.from_position_name, r.from_rank, none)} →{" "}
                      <strong>{positionText(r.to_position_name, r.to_rank, none)}</strong>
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
