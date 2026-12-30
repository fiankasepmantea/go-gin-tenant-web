"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type MouseEvent as ReactMouseEvent } from "react";
import { bff } from "@/lib/api";
import type { Envelope, Group, Me, Page, Position, Unit, User } from "@/lib/types";
import { useI18n } from "@/i18n/provider";
import { AddUserDialog } from "./AddUserDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog/ConfirmDialog";
import { EditUserDialog } from "./EditUserDialog";
import { useCan, usePermissionsReady } from "@/lib/can";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { ImportDialog } from "@/components/ui/ImportDialog/ImportDialog";
import { TransfersDialog } from "./TransfersDialog";
import { TransferDialog } from "./TransferDialog";
import { LevelChangeDialog } from "./LevelChangeDialog";
import { levelLimit } from "@/lib/levels";
import styles from "./UsersView.module.css";

// Ten rows a page: a table of ten reads at a glance, on a phone too.
const PER_PAGE = 10;

type StatusFilter = "" | "true" | "false";
type Pending = { kind: "delete" | "deactivate"; user: User } | null;
type Action = { kind: "transfer" | "promote" | "demote"; user: User } | null;

export function UsersView() {
  const { t, errorText, pageErrorText } = useI18n();
  const can = useCan();
  const ready = usePermissionsReady();
  const mayGroups = can("GET", "groups");
  const mayUnits = can("GET", "units");
  const mayPositions = can("GET", "positions");
  // Mutasi, Naik jabatan and Turun jabatan are permissions of their own (only the heads of units that have units below)
  const mayTransfer = can("POST", "users/:id/transfer");
  const mayPromote = can("POST", "users/:id/promote");
  const mayDemote = can("POST", "users/:id/demote");
  // A user who decides permissions chooses anything; every other user chooses only what is below their own level.
  const canTenant = can("GET", "rbac/endpoints");
  const [myRank, setMyRank] = useState<number | null>(null);
  const limit = levelLimit(canTenant, myRank);

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("");
  const [groupId, setGroupId] = useState("");
  // The text filters contain the text, ignoring case. The applied values are what the list uses; the drafts are
  // what is typed.
  const [username, setUsername] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [nameText, setNameText] = useState("");
  const [nameDraft, setNameDraft] = useState("");

  const [data, setData] = useState<Page<User> | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const [history, setHistory] = useState<User | null>(null);
  const [action, setAction] = useState<Action>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Groups (for the filter and the group names) and the signed-in user (to hide actions on one's own row).
  // Only what the user may read is asked for: a group without the permission for units would only collect 403s.
  useEffect(() => {
    if (!ready) return;
    const ctl = new AbortController();
    if (mayGroups) {
      bff<Envelope<Page<Group>>>("groups?per_page=100&sort=name", { signal: ctl.signal })
        .then((r) => setGroups(r.data.data))
        .catch(() => undefined); // the table still works without group names
    }
    // Without the permission the unit picker is simply not shown.
    if (mayUnits) {
      bff<Envelope<Page<Unit>>>("units?per_page=100&sort=code", { signal: ctl.signal })
        .then((r) => setUnits(r.data.data))
        .catch(() => undefined);
    }
    // Positions: the picker of the user form; without permission it is simply not shown.
    if (mayPositions) {
      bff<Envelope<Page<Position>>>("positions?per_page=100&sort=-level", { signal: ctl.signal })
        .then((r) => setPositions(r.data.data))
        .catch(() => undefined);
    }
    return () => ctl.abort();
  }, [ready, mayGroups, mayUnits, mayPositions]);

  useEffect(() => {
    const ctl = new AbortController();
    bff<Me>("auth/me", { signal: ctl.signal })
      .then((r) => {
        setMeId(r.user_id);
        // The own level decides what the pickers offer. Only a user who does not decide permissions needs it.
        if (canTenant || !ready) return undefined;
        return bff<Envelope<User>>(`users/${r.user_id}`, { signal: ctl.signal }).then((u) => setMyRank(u.data.group_rank ?? null));
      })
      .catch(() => undefined);
    return () => ctl.abort();
  }, [canTenant, ready]);

  useEffect(() => {
    const ctl = new AbortController();
    const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE), sort: "-created_at" });
    if (status) params.set("is_active", status);
    if (groupId) params.set("group_id", groupId);
    if (username) params.set("username", username);
    if (nameText) params.set("q", nameText);

    setLoading(true);
    bff<Envelope<Page<User>>>(`users?${params.toString()}`, { signal: ctl.signal })
      .then((r) => {
        setData(r.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (ctl.signal.aborted) return;
        setError(pageErrorText(err));
      })
      .finally(() => {
        if (!ctl.signal.aborted) setLoading(false);
      });
    return () => ctl.abort();
    // errorText changes with the language; a language switch must not refetch the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status, groupId, username, nameText, reloadKey]);

  const groupName = useMemo(() => new Map(groups.map((g) => [g.group_id, g.name])), [groups]);

  function applyUsername(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setUsername(usernameDraft.trim());
    setNameText(nameDraft.trim());
  }

  function clearFilters() {
    setPage(1);
    setStatus("");
    setGroupId("");
    setUsername("");
    setUsernameDraft("");
    setNameText("");
    setNameDraft("");
  }

  async function setActive(user: User, active: boolean) {
    await bff(`users/${user.user_id}`, { method: "PATCH", body: JSON.stringify({ is_active: active }) });
    reload();
  }

  async function remove(user: User) {
    await bff(`users/${user.user_id}`, { method: "DELETE" });
    // Deleting the last row of the last page would leave an empty page behind.
    if (data && data.data.length === 1 && page > 1) setPage(page - 1);
    else reload();
  }

  // The menu "More" closes when one of its actions is chosen.
  function closeMenu(el: HTMLElement) {
    el.closest("details")?.removeAttribute("open");
  }

  function openAction(e: ReactMouseEvent<HTMLButtonElement>, next: NonNullable<Action>) {
    closeMenu(e.currentTarget);
    setAction(next);
  }

  const rows = data?.data ?? [];
  const total = data?.total_data ?? 0;
  const from = rows.length === 0 ? 0 : ((data?.curr_page ?? 1) - 1) * PER_PAGE + 1;
  const to = rows.length === 0 ? 0 : from + rows.length - 1;
  const filtered = Boolean(status || groupId || username || nameText);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("users.title")}</h1>
          <p className="muted">{t("users.count", { n: total })}</p>
        </div>
        <div className="toolbar">
          {can("POST", "users/import") && (
            <button type="button" className="btn" onClick={() => setImportOpen(true)}>
              {t("users.import")}
            </button>
          )}
          {can("POST", "users") && (
            <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}>
              {t("users.add")}
            </button>
          )}
        </div>
      </div>

      <form className={`row ${styles["filters"]}`} onSubmit={applyUsername}>
        <div className="field">
          <label htmlFor="f-name">{t("users.filterName")}</label>
          <input id="f-name" className="input" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} spellCheck={false} />
        </div>
        <div className="field">
          <label htmlFor="f-username">{t("users.filterUsername")}</label>
          <input
            id="f-username"
            className="input"
            value={usernameDraft}
            onChange={(e) => setUsernameDraft(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
        <div className="field">
          <label htmlFor="f-group">{t("users.group")}</label>
          <select
            id="f-group"
            className="select"
            value={groupId}
            onChange={(e) => {
              setPage(1);
              setGroupId(e.target.value);
            }}
          >
            <option value="">{t("users.allGroups")}</option>
            {groups.map((g) => (
              <option key={g.group_id} value={g.group_id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-status">{t("users.status")}</label>
          <select
            id="f-status"
            className="select"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value as StatusFilter);
            }}
          >
            <option value="">{t("users.allStatus")}</option>
            <option value="true">{t("users.active")}</option>
            <option value="false">{t("users.inactive")}</option>
          </select>
        </div>
        <button type="submit" className="btn">
          {t("users.filterApply")}
        </button>
        {filtered && (
          <button type="button" className="btn" onClick={clearFilters}>
            {t("users.filterClear")}
          </button>
        )}
      </form>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <div className="table-wrap" aria-busy={loading}>
        <table className="users-table">
          <thead>
            <tr>
              <th>{t("users.name")}</th>
              <th>Username</th>
              <th>{t("users.group")}</th>
              <th>{t("users.status")}</th>
              <th className="num">{t("users.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const self = u.user_id === meId;
              return (
                <tr key={u.user_id}>
                  <td className="cell-name">
                    <Avatar userId={u.user_id} name={u.name} fileId={u.avatar_file_id} size="sm" />
                    <div className={styles["cell-name-text"]}>
                      <strong>{u.name}</strong>
                      <span>{u.email}</span>
                    </div>
                  </td>
                  <td className="mono" data-label="Username">{u.username}</td>
                  <td className={u.group_id ? undefined : "muted"} data-label={t("users.group")}>
                    {u.group_id ? (u.group_name ?? groupName.get(u.group_id) ?? "…") : t("users.noGroup")}
                    {u.position_name ? ` · ${u.position_name}` : ""}
                    {u.group_id && (u.group_rank ?? 0) > 0 ? ` · ${t("users.rankShort")} ${u.group_rank}` : ""}
                    {(u.extra_groups ?? []).map((x) => ` + ${x.name}`).join("")}
                    {u.unit_name ? ` · ${u.unit_name}` : ""}
                  </td>
                  <td data-label={t("users.status")}>
                    <span className={u.is_active ? "badge badge-ok" : "badge"}>
                      {u.is_active ? t("users.active") : t("users.inactive")}
                    </span>
                  </td>
                  <td className="num">
                    {self ? (
                      <span className="muted">{t("users.you")}</span>
                    ) : u.can_manage === false ? (
                      <span className="muted">{t("users.viewOnly")}</span>
                    ) : (
                      <div className="actions">
                        {can("PATCH", "users/:id") && (
                          <button type="button" className="btn btn-sm" onClick={() => setEditing(u)}>
                            {t("users.edit")}
                          </button>
                        )}
                        {!can("PATCH", "users/:id") ? null : u.is_active ? (
                          <button type="button" className="btn btn-sm" onClick={() => setPending({ kind: "deactivate", user: u })}>
                            {t("users.deactivate")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setActive(u, true).catch((err: unknown) => setError(errorText(err)))}
                          >
                            {t("users.activate")}
                          </button>
                        )}
                        {can("DELETE", "users/:id") && (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => setPending({ kind: "delete", user: u })}>
                            {t("users.delete")}
                          </button>
                        )}
                        {(mayTransfer || mayPromote || mayDemote || can("GET", "users/:id/transfers")) && (
                          <details className={styles["more"]}>
                            <summary className="btn btn-sm">{t("users.more")}</summary>
                            <div className={styles["more-list"]}>
                              {mayTransfer && (
                                <button type="button" className="btn btn-sm" onClick={(e) => openAction(e, { kind: "transfer", user: u })}>
                                  {t("users.transfer")}
                                </button>
                              )}
                              {mayPromote && (
                                <button type="button" className="btn btn-sm" onClick={(e) => openAction(e, { kind: "promote", user: u })}>
                                  {t("users.promote")}
                                </button>
                              )}
                              {mayDemote && (
                                <button type="button" className="btn btn-sm" onClick={(e) => openAction(e, { kind: "demote", user: u })}>
                                  {t("users.demote")}
                                </button>
                              )}
                              {can("GET", "users/:id/transfers") && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={(e) => {
                                    closeMenu(e.currentTarget);
                                    setHistory(u);
                                  }}
                                >
                                  {t("users.history")}
                                </button>
                              )}
                            </div>
                          </details>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!loading && rows.length === 0 && !error && <p className="empty">{t("users.empty")}</p>}
        {loading && rows.length === 0 && <p className="empty">{t("users.loading")}</p>}
      </div>

      <div className={styles["pager"]}>
        <span>{t("users.showing", { from, to, total })}</span>
        <div className="row">
          <button type="button" className="btn" disabled={!data?.prev_page || loading} onClick={() => data?.prev_page && setPage(data.prev_page)}>
            {t("users.prev")}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!data || data.curr_page >= data.total_pages || loading}
            onClick={() => data && setPage(data.curr_page + 1)}
          >
            {t("users.next")}
          </button>
        </div>
      </div>

      {addOpen && <AddUserDialog open groups={groups} units={units} positions={positions} limit={limit} onClose={() => setAddOpen(false)} onCreated={reload} />}
      {editing && <EditUserDialog open user={editing} groups={groups} onClose={() => setEditing(null)} onSaved={reload} />}
      {action?.kind === "transfer" && (
        <TransferDialog open user={action.user} groups={groups} units={units} limit={limit} onClose={() => setAction(null)} onSaved={reload} />
      )}
      {(action?.kind === "promote" || action?.kind === "demote") && (
        <LevelChangeDialog
          open
          user={action.user}
          direction={action.kind}
          groups={groups}
          positions={positions}
          limit={limit}
          onClose={() => setAction(null)}
          onSaved={reload}
        />
      )}
      {history && <TransfersDialog open user={history} onClose={() => setHistory(null)} />}
      {importOpen && <ImportDialog open onClose={() => setImportOpen(false)} onImported={reload} />}
      {pending && (
        <ConfirmDialog
          open
          danger={pending.kind === "delete"}
          title={pending.kind === "delete" ? t("users.deleteTitle") : t("users.deactivateTitle")}
          body={t(pending.kind === "delete" ? "users.deleteBody" : "users.deactivateBody", {
            name: pending.user.name,
            username: pending.user.username,
          })}
          onClose={() => setPending(null)}
          onConfirm={() => (pending.kind === "delete" ? remove(pending.user) : setActive(pending.user, false))}
        />
      )}
    </>
  );
}
