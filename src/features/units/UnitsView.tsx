"use client";

import { useCallback, useEffect, useState } from "react";
import { bff } from "@/lib/api";
import type { Envelope, Page, Unit, User } from "@/lib/types";
import { useCan } from "@/lib/can";
import { useI18n } from "@/i18n/provider";
import { ImportDialog } from "@/components/ui/ImportDialog/ImportDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog/Dialog";
import { UnitDialog } from "./UnitDialog";

// An organisation has a few hundred units at most; the API pages at most 100 per request.
const PER_PAGE = 100;

export function UnitsView() {
  const { t, errorText, pageErrorText } = useI18n();
  const can = useCan();
  const [importOpen, setImportOpen] = useState(false);
  const [data, setData] = useState<Page<Unit> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [formFor, setFormFor] = useState<Unit | "new" | null>(null);
  const [deleting, setDeleting] = useState<Unit | null>(null);
  const [blocked, setBlocked] = useState<{ unit: Unit; reason: "users" | "below"; n: number } | null>(null);
  const [checking, setChecking] = useState(false);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    bff<Envelope<Page<Unit>>>(`units?per_page=${PER_PAGE}&sort=code`, { signal: ctl.signal })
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

  // The API refuses to delete a unit with users or units below it; checking first lets the page say why.
  async function startDelete(u: Unit) {
    const below = rows.filter((o) => o.code !== u.code && o.code.startsWith(u.code)).length;
    if (below > 0) {
      setBlocked({ unit: u, reason: "below", n: below });
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const r = await bff<Envelope<Page<User>>>(`users?unit_id=${encodeURIComponent(u.unit_id)}&per_page=1`);
      if (r.data.total_data > 0) setBlocked({ unit: u, reason: "users", n: r.data.total_data });
      else setDeleting(u);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setChecking(false);
    }
  }

  async function remove(u: Unit) {
    await bff(`units/${u.unit_id}`, { method: "DELETE" });
    reload();
  }

  // The depth of a unit is its number of ancestors: the units whose code is a proper prefix of its own.
  const depth = (u: Unit) => rows.filter((o) => o.code !== u.code && u.code.startsWith(o.code)).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("units.title")}</h1>
          <p className="muted">{t("units.count", { n: data?.total_data ?? 0 })}</p>
        </div>
        <div className="toolbar">
          {can("POST", "units/import") && (
            <button type="button" className="btn" onClick={() => setImportOpen(true)}>
              {t("import.button")}
            </button>
          )}
          {can("POST", "units") && (
            <button type="button" className="btn btn-primary" onClick={() => setFormFor("new")}>
              {t("units.add")}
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
              <th>{t("units.code")}</th>
              <th>{t("units.name")}</th>
              <th className="num">{t("units.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.unit_id}>
                <td className="mono" data-label={t("units.code")}>
                  {u.code}
                </td>
                <td className="cell-name" style={{ paddingLeft: depth(u) * 16 }}>
                  <strong>{u.name}</strong>
                </td>
                <td className="num">
                  <div className="actions">
                    {can("PATCH", "units/:id") && u.can_manage !== false && (
                      <button type="button" className="btn btn-sm" onClick={() => setFormFor(u)}>
                        {t("units.edit")}
                      </button>
                    )}
                    {can("DELETE", "units/:id") && u.can_manage !== false && (
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => startDelete(u)} disabled={checking}>
                        {t("units.delete")}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && !error && <p className="empty">{t("units.empty")}</p>}
        {loading && rows.length === 0 && <p className="empty">{t("units.loading")}</p>}
      </div>

      {importOpen && <ImportDialog resource="units" open onClose={() => setImportOpen(false)} onImported={reload} />}
      {formFor && (
        <UnitDialog open unit={formFor === "new" ? null : formFor} onClose={() => setFormFor(null)} onSaved={reload} />
      )}
      {blocked && (
        <Dialog open onClose={() => setBlocked(null)} title={t("units.deleteBlockedTitle")}>
          <p>
            {t(blocked.reason === "users" ? "units.deleteBlockedUsers" : "units.deleteBlockedBelow", {
              n: blocked.n,
              name: blocked.unit.name,
            })}
          </p>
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
          title={t("units.deleteTitle")}
          body={t("units.deleteBody", { name: deleting.name })}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove(deleting)}
        />
      )}
    </>
  );
}
