import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, ListFilter, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@shared/ui/primitives";
import "./audit.css";

type Audit = {
  id: string;
  created_at: string;
  action: string;
  subject: string | null;
  user_id: string | null;
};
type AuditPage = { items: Audit[]; actions: string[]; has_next: boolean };
const empty = { action: "", actor_id: "", subject: "", start: "", end: "" };
type Filters = typeof empty;

export function useAudit(
  id: string,
  enabled: boolean,
  page: number,
  firstPage: () => void,
) {
  const [filters, setFilters] = useState(empty);
  const [draft, setDraft] = useState(empty);
  const dirty = (Object.keys(empty) as (keyof Filters)[]).some(
    (key) => draft[key] !== filters[key],
  );
  const query = useQuery({
    queryKey: ["admin/audit/search", id, filters, page],
    queryFn: () =>
      api<AuditPage>("admin/audit/search", "POST", {
        page,
        ...Object.fromEntries(
          Object.entries(filters).filter(([, value]) => value),
        ),
      }),
    enabled,
    staleTime: 0,
  });
  function apply(next: Filters) {
    if (page === 1 && next === filters) void query.refetch();
    setFilters(next);
    setDraft(next);
    firstPage();
  }
  return { draft, setDraft, dirty, apply, query };
}

export function AuditFilters({
  search,
}: {
  search: ReturnType<typeof useAudit>;
}) {
  const { draft, setDraft, apply, query } = search;
  const actions = query.data?.actions ?? (draft.action ? [draft.action] : []);
  return (
    <form
      className="panel audit-filters"
      autoComplete="off"
      aria-label="Filter audit log"
      onSubmit={(event) => {
        event.preventDefault();
        apply(draft);
      }}
    >
      <div className="audit-fields">
        <label className="field">
          Action
          <select
            value={draft.action}
            onChange={(e) => setDraft({ ...draft, action: e.target.value })}
          >
            <option value="">All actions</option>
            {actions.map((action) => (
              <option key={action}>{action}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Actor ID
          <input
            placeholder="Account ID"
            value={draft.actor_id}
            pattern="[a-f0-9]{32}"
            title="Paste a 32-character hexadecimal account ID"
            spellCheck={false}
            onChange={(e) =>
              setDraft({
                ...draft,
                actor_id: e.target.value.trim().toLowerCase(),
              })
            }
          />
        </label>
        <label className="field">
          Subject
          <input
            placeholder="ID or exact value"
            value={draft.subject}
            maxLength={80}
            pattern="[a-zA-Z0-9_\-]+"
            title="Use letters, numbers, hyphens or underscores"
            spellCheck={false}
            onChange={(e) =>
              setDraft({ ...draft, subject: e.target.value.trim() })
            }
          />
        </label>
        <label className="field">
          From (UTC)
          <input
            type="date"
            max={draft.end || "9999-12-31"}
            value={draft.start}
            onChange={(e) => setDraft({ ...draft, start: e.target.value })}
          />
        </label>
        <label className="field">
          Through (UTC)
          <input
            type="date"
            min={draft.start}
            max="9999-12-31"
            value={draft.end}
            onChange={(e) => setDraft({ ...draft, end: e.target.value })}
          />
        </label>
      </div>
      <div className="split flex-wrap">
        <p className="fine">
          Copy account IDs from Accounts. Both dates are inclusive.
        </p>
        <div className="actions">
          <Button variant="ghost" type="button" onClick={() => apply(empty)}>
            <RotateCcw size={15} />
            Reset
          </Button>
          <Button type="submit" disabled={query.isFetching}>
            <ListFilter size={16} />
            Apply filters
          </Button>
        </div>
      </div>
    </form>
  );
}

export function Identifier({
  value,
  label,
}: {
  value: string | null;
  label: string;
}) {
  const [status, setStatus] = useState("");
  if (!value) return <span className="fine">—</span>;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
    } catch {
      setStatus("Select and copy the text manually.");
    }
  }
  return (
    <div className="audit-id">
      <span className="mono">{value}</span>
      <Button
        size="icon"
        variant="ghost"
        aria-label={`Copy ${label} ${value}`}
        title={`Copy ${label}`}
        onClick={() => copy(value)}
        onBlur={() => setStatus("")}
      >
        {status === "Copied" ? <Check className="success" /> : <Copy />}
      </Button>
      <span role="status" className={status === "Copied" ? "sr-only" : "fine"}>
        {status}
      </span>
    </div>
  );
}

export function AuditTable({ items }: { items: Audit[] }) {
  if (!items.length)
    return (
      <div className="panel audit-empty">
        <h2>No matching events</h2>
        <p>Check the IDs, widen the date range or reset the filters.</p>
      </div>
    );
  return (
    <table aria-label="Audit events" className="audit-table">
      <thead>
        <tr>
          <th scope="col">Time (UTC)</th>
          <th scope="col">Action</th>
          <th scope="col">Actor ID</th>
          <th scope="col">Subject</th>
        </tr>
      </thead>
      <tbody>
        {items.map((event) => (
          <tr key={event.id}>
            <td>
              <time className="mono" dateTime={event.created_at}>
                {new Date(event.created_at)
                  .toISOString()
                  .replace("T", " ")
                  .slice(0, 19)}
                <span className="audit-mobile"> UTC</span>
              </time>
            </td>
            <td>
              <strong>{event.action}</strong>
            </td>
            <td>
              <span className="audit-mobile fine">Actor ID</span>
              <Identifier value={event.user_id} label="actor ID" />
            </td>
            <td>
              <span className="audit-mobile fine">Subject</span>
              <Identifier value={event.subject} label="subject" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
