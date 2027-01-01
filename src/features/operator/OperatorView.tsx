"use client";

import { useCallback, useEffect, useState } from "react";
import { operatorApi, operatorLogout } from "@/lib/api";
import { operatorState, type OperatorState, type OperatorTenant } from "@/lib/operator";
import type { Envelope, Page } from "@/lib/types";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog/Dialog";
import { LangSwitch } from "@/components/ui/LangSwitch/LangSwitch";
import { OperatorContractDialog } from "./OperatorContractDialog";
import { OperatorTenantDialog } from "./OperatorTenantDialog";

const BADGE: Record<OperatorState, string> = {
  suspended: "badge badge-bad",
  overdue: "badge badge-bad",
  grace: "badge badge-warn",
  soon: "badge badge-warn",
  ok: "badge badge-ok",
  open: "badge",
};

// The platform side: every tenant with its contract, the ones that need a call first. The operator sets the contract,
// suspends or resumes a tenant and can run the check for ended contracts at once (the server also runs it by itself).
export function OperatorView() {
  const { t, lang, errorText } = useI18n();
  const [rows, setRows] = useState<OperatorTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<OperatorTenant | null>(null);
  const [renaming, setRenaming] = useState<OperatorTenant | null>(null);
  const [creating, setCreating] = useState(false);
  const [suspending, setSuspending] = useState<OperatorTenant | null>(null);
  const [resuming, setResuming] = useState<OperatorTenant | null>(null);
  const [enforcing, setEnforcing] = useState(false);
  const [enforced, setEnforced] = useState<string[] | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    operatorApi<Envelope<Page<OperatorTenant>>>("tenants")
      .then((r) => {
        if (!live) return;
        setRows(r.data.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (live) setError(errorText(err));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
    // errorText changes with the language; a language switch must not refetch the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const money = new Intl.NumberFormat(lang === "id" ? "id-ID" : "en-US", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
  const day = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)) : "—";

  const needAttention = rows.filter((r) => ["suspended", "overdue", "grace", "soon"].includes(operatorState(r))).length;

  async function suspend(r: OperatorTenant) {
    await operatorApi(`tenants/${r.code}/suspend`, { method: "POST", body: JSON.stringify({}) });
    reload();
  }
  async function resume(r: OperatorTenant) {
    await operatorApi(`tenants/${r.code}/resume`, { method: "POST" });
    reload();
  }
  async function enforce() {
    setEnforcing(true);
    setError(null);
    try {
      const r = await operatorApi<Envelope<{ suspended: string[] }>>("enforce", { method: "POST" });
      setEnforced(r.data.suspended);
      reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setEnforcing(false);
    }
  }
  async function signOut() {
    await operatorLogout();
    window.location.assign("/operator/login");
  }

  function daysText(r: OperatorTenant): string {
    if (r.days_left === null) return t("operator.noEnd");
    if (r.days_left >= 0) return t("operator.daysLeft", { n: r.days_left });
    return t("operator.daysLate", { n: -r.days_left });
  }

  return (
    <main className="main" style={{ maxWidth: 1200, margin: "0 auto", width: "100%" }}>
      <div className="page-head">
        <div>
          <h1>{t("operator.title")}</h1>
          <p className="muted">{t("operator.summary", { n: rows.length, m: needAttention })}</p>
        </div>
        <div className="toolbar">
          <LangSwitch />
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            {t("operator.newTenant")}
          </button>
          <button type="button" className="btn" onClick={enforce} disabled={enforcing}>
            {enforcing ? t("operator.enforcing") : t("operator.enforce")}
          </button>
          <button type="button" className="btn" onClick={signOut}>
            {t("nav.signOut")}
          </button>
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
              <th>{t("operator.tenant")}</th>
              <th>{t("operator.status")}</th>
              <th>{t("operator.period")}</th>
              <th className="num">{t("operator.amount")}</th>
              <th className="num">{t("operator.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const state = operatorState(r);
              return (
                <tr key={r.code}>
                  <td className="cell-name" data-label={t("operator.tenant")}>
                    <strong>{r.name}</strong>
                    <br />
                    <span className="mono muted">{r.code}</span>
                  </td>
                  <td data-label={t("operator.status")}>
                    <span className={BADGE[state]}>{t(`operator.state.${state}` as MessageKey)}</span>
                    <br />
                    <span className="muted">{state === "suspended" && r.suspended_reason ? r.suspended_reason : daysText(r)}</span>
                  </td>
                  <td data-label={t("operator.period")}>
                    {day(r.contract_starts_on)} – {day(r.contract_ends_on)}
                    <br />
                    <span className="muted">{t("operator.graceDays", { n: r.grace_days })}</span>
                  </td>
                  <td className="num mono" data-label={t("operator.amount")}>
                    {r.contract_amount === null ? "—" : money.format(r.contract_amount)}
                  </td>
                  <td className="num">
                    <div className="actions">
                      <button type="button" className="btn btn-sm" onClick={() => setEditing(r)}>
                        {t("operator.editContract")}
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => setRenaming(r)}>
                        {t("operator.rename")}
                      </button>
                      {r.status === "active" ? (
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => setSuspending(r)}>
                          {t("operator.suspend")}
                        </button>
                      ) : (
                        <button type="button" className="btn btn-sm" onClick={() => setResuming(r)}>
                          {t("operator.resume")}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!loading && rows.length === 0 && !error && <p className="empty">{t("operator.empty")}</p>}
        {loading && rows.length === 0 && <p className="empty">{t("operator.loading")}</p>}
      </div>

      {creating && <OperatorTenantDialog onClose={() => setCreating(false)} onSaved={reload} />}
      {renaming && <OperatorTenantDialog tenant={renaming} onClose={() => setRenaming(null)} onSaved={reload} />}
      {editing && <OperatorContractDialog tenant={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {suspending && (
        <ConfirmDialog
          open
          danger
          title={t("operator.suspendTitle")}
          body={t("operator.suspendBody", { name: suspending.name })}
          onClose={() => setSuspending(null)}
          onConfirm={() => suspend(suspending)}
        />
      )}
      {resuming && (
        <ConfirmDialog
          open
          title={t("operator.resumeTitle")}
          body={t(resuming.overdue ? "operator.resumeBodyOverdue" : "operator.resumeBody", { name: resuming.name })}
          onClose={() => setResuming(null)}
          onConfirm={() => resume(resuming)}
        />
      )}
      {enforced && (
        <Dialog open onClose={() => setEnforced(null)} title={t("operator.enforceTitle")}>
          <p>{enforced.length === 0 ? t("operator.enforceNone") : t("operator.enforceDone", { list: enforced.join(", ") })}</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" onClick={() => setEnforced(null)}>
              {t("form.close")}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
