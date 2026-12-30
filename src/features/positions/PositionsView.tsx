"use client";

import { useCallback, useEffect, useState } from "react";
import { bff } from "@/lib/api";
import type { Envelope, Page, Position, User } from "@/lib/types";
import { useCan } from "@/lib/can";
import { useI18n } from "@/i18n/provider";
import { ImportDialog } from "@/components/ui/ImportDialog/ImportDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog/Dialog";
import { PositionDialog } from "./PositionDialog";

// An organisation has a few dozen positions; the API pages at most 100 per request.
const PER_PAGE = 100;

// The master list of jobs. The most senior is on top: the order of the levels is the ladder of the organisation.
export function PositionsView() {
  const { t, errorText, pageErrorText } = useI18n();
  const can = useCan();
  const [importOpen, setImportOpen] = useState(false);
  const [data, setData] = useState<Page<Position> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [formFor, setFormFor] = useState<Position | "new" | null>(null);
  const [deleting, setDeleting] = useState<Position | null>(null);
  const [blocked, setBlocked] = useState<{ position: Position; n: number } | null>(null);
  const [checking, setChecking] = useState(false);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    bff<Envelope<Page<Position>>>(`positions?per_page=${PER_PAGE}&sort=-level`, { signal: ctl.signal })
      .then((r) => {
        setData(r.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!ctl.signal.aborted) setError(pageErrorText(err));
      })
      .finally(() => {
        if (!ctl.signal.aborted) setLoading(false);
      });
    return () => ctl.abort();
    // errorText changes with the language; a language switch must not refetch the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const rows = data?.data ?? [];

  // The API refuses to delete a position somebody holds; checking first lets the page say why.
  async function startDelete(p: Position) {
    setChecking(true);
    setError(null);
    try {
      const r = await bff<Envelope<Page<User>>>(`users?position_id=${encodeURIComponent(p.position_id)}&per_page=1`);
      if (r.data.total_data > 0) setBlocked({ position: p, n: r.data.total_data });
      else setDeleting(p);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setChecking(false);
    }
  }

  async function remove(p: Position) {
    await bff(`positions/${p.position_id}`, { method: "DELETE" });
    reload();
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("positions.title")}</h1>
          <p className="muted">{t("positions.count", { n: data?.total_data ?? 0 })}</p>
        </div>
        <div className="toolbar">
          {can("POST", "positions/import") && (
            <button type="button" className="btn" onClick={() => setImportOpen(true)}>
              {t("import.button")}
            </button>
          )}
          {can("POST", "positions") && (
            <button type="button" className="btn btn-primary" onClick={() => setFormFor("new")}>
              {t("positions.add")}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <div className="table-wrap" aria-busy={loading}>
        <table className="users-table">
          <thead>
            <tr>
              <th>{t("positions.level")}</th>
              <th>{t("positions.name")}</th>
              <th>{t("positions.holders")}</th>
              <th>{t("positions.description")}</th>
              <th className="num">{t("positions.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.position_id}>
                <td className="mono" data-label={t("positions.level")}>
                  {p.level}
                </td>
                <td className="cell-name">
                  <strong>{p.name}</strong>
                </td>
                <td data-label={t("positions.holders")}>
                  {(p.max_per_unit ?? 0) > 0 ? <span className="badge badge-ok">{t("positions.maxPerUnit", { n: p.max_per_unit ?? 0 })}</span> : <span className="muted">{t("positions.manyPerUnit")}</span>}
                </td>
                <td data-label={t("positions.description")}>{p.description || "—"}</td>
                <td className="num">
                  <div className="actions">
                    {can("PATCH", "positions/:id") && p.can_manage !== false && (
                      <button type="button" className="btn btn-sm" onClick={() => setFormFor(p)}>
                        {t("positions.edit")}
                      </button>
                    )}
                    {can("DELETE", "positions/:id") && p.can_manage !== false && (
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => startDelete(p)} disabled={checking}>
                        {t("positions.delete")}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && !error && <p className="empty">{t("positions.empty")}</p>}
        {loading && rows.length === 0 && <p className="empty">{t("positions.loading")}</p>}
      </div>

      {importOpen && <ImportDialog resource="positions" open onClose={() => setImportOpen(false)} onImported={reload} />}
      {formFor && (
        <PositionDialog
          open
          position={formFor === "new" ? null : formFor}
          ladder={rows.map((r) => `${r.name} ${r.level}`).join(" · ")}
          onClose={() => setFormFor(null)}
          onSaved={reload}
        />
      )}
      {blocked && (
        <Dialog open onClose={() => setBlocked(null)} title={t("positions.deleteBlockedTitle")}>
          <p>{t("positions.deleteBlocked", { n: blocked.n, name: blocked.position.name })}</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" onClick={() => setBlocked(null)}>
              {t("form.close")}
            </button>
          </div>
        </Dialog>
      )}
      {deleting && (
        <ConfirmDialog
          open
          danger
          title={t("positions.deleteTitle")}
          body={t("positions.deleteBody", { name: deleting.name })}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove(deleting)}
        />
      )}
    </>
  );
}
