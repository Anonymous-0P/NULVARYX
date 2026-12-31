"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Protected } from "@/components/auth";
import { api, useData, errorText } from "@/lib/api";
import { Button, Problem, Loading } from "@shared/ui/primitives";
import { AuditFilters, AuditTable, Identifier, useAudit } from "./audit";
import { HistoryList, type HistoryPage } from "./history";

type AdminPerson = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  disabled: boolean;
  verified: boolean;
  created_at: string;
};
type AccountPage = { items: AdminPerson[]; total: number };
type Ticket = {
  id: string;
  category: string;
  email: string;
  message: string;
  created_at: string;
};
type Stats = {
  sessions: number;
  users: number;
  completed: number;
  lessons: number;
};
const tabs = ["Accounts", "Audit log", "Inbox", "Lesson history"];
function Admin({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const [lessonFilter, setLessonFilter] = useState("");
  const [tab, setTab] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cache = useQueryClient();
  const stats = useData<Stats>("admin/overview", true, id);
  const users = useData<AccountPage>(
    "admin/users?q=" + encodeURIComponent(filter) + "&page=" + page,
    tab === 0,
    id,
  );
  const search = useAudit(id, tab === 1, page, () => setPage(1));
  const audit = search.query;
  const inbox = useData<Ticket[]>("admin/inbox?page=" + page, tab === 2, id);
  const history = useData<HistoryPage>(
    "admin/lessons/history?q=" +
      encodeURIComponent(lessonFilter) +
      "&page=" +
      page,
    tab === 3,
    id,
  );
  const current = [users, audit, inbox, history][tab];
  async function change(url: string, confirmation: string, disabled?: boolean) {
    if (!window.confirm(confirmation)) return;
    setBusy(true);
    setError("");
    try {
      if (disabled === undefined) await api(url, "DELETE");
      else await api(url, "PATCH", { disabled });
      await cache.invalidateQueries({
        predicate: (q) => String(q.queryKey[0]).startsWith("admin/"),
      });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function exportPage() {
    const url = URL.createObjectURL(
      new Blob(
        [JSON.stringify(tab === 1 ? audit.data?.items : current.data, null, 2)],
        {
          type: "application/json",
        },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "nulvaryx-" + tab + "-" + page + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const last =
    tab === 0
      ? page * 10 >= (users.data?.total ?? 0)
      : tab === 1
        ? !audit.data?.has_next
        : tab === 3
          ? page * 10 >= (history.data?.total ?? 0)
          : (inbox.data?.length ?? 0) < 10;
  return (
    <div className="wrap page admin">
      <div className="intro">
        <div className="eyebrow">
          <ShieldCheck size={16} />
          Administration
        </div>
        <h1>Platform activity</h1>
      </div>
      {stats.data ? (
        <section className="panel stats">
          {Object.entries({
            Accounts: stats.data.users,
            "Active sessions": stats.data.sessions,
            "Published lessons": stats.data.lessons,
            "Completed lessons": stats.data.completed,
          }).map(([label, count]) => (
            <div key={label}>
              {label}
              <strong>{count}</strong>
            </div>
          ))}
        </section>
      ) : stats.error ? (
        <Problem text={errorText(stats.error)} />
      ) : (
        <Loading />
      )}
      <div className="tab-list path-tabs">
        {tabs.map((t, i) => (
          <button
            key={t}
            aria-pressed={tab === i}
            onClick={() => {
              setPage(1);
              setTab(i);
              setError("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 1 && <AuditFilters search={search} />}
      <div className="split flex-wrap">
        {tab === 0 || tab === 3 ? (
          <label className="search-field">
            <Search size={16} />
            <input
              value={tab === 3 ? lessonFilter : filter}
              aria-label={
                tab === 3 ? "Search lesson history" : "Search accounts"
              }
              maxLength={80}
              placeholder={
                tab === 3
                  ? "Search by lesson title or ID"
                  : "Search by name or email"
              }
              onChange={(e) => {
                if (tab === 3) setLessonFilter(e.target.value);
                else setFilter(e.target.value);
                setPage(1);
              }}
            />
          </label>
        ) : tab === 1 ? (
          <span role="status" className="fine">
            {search.dirty
              ? "Apply your changes to update results."
              : audit.data && !audit.error
                ? `${audit.data.items.length} ${audit.data.items.length === 1 ? "event" : "events"} on this page · Newest first`
                : ""}
          </span>
        ) : (
          <span />
        )}
        {tab !== 2 && (
          <Button
            variant="secondary"
            size="small"
            onClick={exportPage}
            disabled={
              !current.data ||
              !!current.error ||
              (tab === 1 && (search.dirty || !audit.data?.items.length))
            }
          >
            <Download size={16} />
            Export page
          </Button>
        )}
      </div>
      {error && <Problem text={error} />}
      {current.error ? (
        <Problem
          text={errorText(current.error)}
          retry={() => current.refetch()}
        />
      ) : current.isPending ? (
        <Loading />
      ) : tab === 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Account</th>
                <th>Roles</th>
                <th>Verification</th>
                <th>Status</th>
                <th>Access</th>
              </tr>
            </thead>
            <tbody>
              {users.data?.items.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <p>{u.email}</p>
                    <Identifier value={u.id} label="account ID" />
                  </td>
                  <td>{u.roles.join(", ")}</td>
                  <td>{u.verified ? "Verified" : "Pending"}</td>
                  <td>{u.disabled ? "Suspended" : "Active"}</td>
                  <td>
                    {u.roles.includes("platform-admin") ? (
                      "Protected"
                    ) : (
                      <Button
                        variant={u.disabled ? "secondary" : "danger"}
                        size="small"
                        disabled={busy}
                        onClick={() =>
                          change(
                            "admin/users/" + u.id,
                            (u.disabled
                              ? "Restore access for "
                              : "Suspend access and revoke sessions for ") +
                              u.email +
                              "?",
                            !u.disabled,
                          )
                        }
                      >
                        {u.disabled ? "Restore" : "Suspend"}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!users.data?.items.length && (
            <p className="empty">No accounts found.</p>
          )}
        </div>
      ) : tab === 1 ? (
        <AuditTable items={audit.data?.items ?? []} />
      ) : tab === 3 ? (
        <HistoryList data={history.data} />
      ) : (
        <div className="stack">
          {!inbox.data?.length && (
            <p className="empty">No inquiries on this page.</p>
          )}
          {inbox.data?.map((t) => (
            <section className="unit panel" key={t.id}>
              <div className="split">
                <strong>
                  {t.category} · {t.id.slice(0, 10)}
                </strong>
                <Button
                  variant="danger"
                  size="small"
                  disabled={busy}
                  onClick={() =>
                    change(
                      "admin/inbox/" + t.id,
                      "Permanently remove this message?",
                    )
                  }
                >
                  Remove
                </Button>
              </div>
              <p className="fine">
                {t.email} · {new Date(t.created_at).toLocaleString()}
              </p>
              <p className="whitespace-pre-wrap">{t.message}</p>
            </section>
          ))}
        </div>
      )}
      <div className="split pagination">
        <Button
          variant="secondary"
          size="small"
          disabled={page === 1 || (tab === 1 && search.dirty)}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft size={14} />
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          variant="secondary"
          size="small"
          disabled={
            last ||
            (tab === 1 && (search.dirty || !!audit.error)) ||
            (tab === 3 && !!history.error)
          }
          onClick={() => setPage(page + 1)}
        >
          Next <ChevronRight size={14} />
        </Button>
      </div>
    </div>
  );
}
export default function Page() {
  return (
    <Protected>
      {(u) =>
        u.admin ? (
          <Admin id={u.id} />
        ) : (
          <div className="wrap page">
            <h1>Access restricted</h1>
            <p>Platform administrator permission is required.</p>
          </div>
        )
      }
    </Protected>
  );
}
