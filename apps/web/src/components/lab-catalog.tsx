"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Archive,
  Boxes,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  FileDiff,
  Files,
  Flag,
  FolderSearch,
  History,
  Link2,
  ListFilter,
  LockKeyhole,
  Mountain,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  TableProperties,
  Users,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { Button, Problem } from "@shared/ui/primitives";
import type { LabMachine } from "@/lib/api";
import type { MachineStatus } from "./machines";

const icons: Record<string, LucideIcon> = {
  atlas: FolderSearch,
  relay: ListFilter,
  beacon: Link2,
  drift: Clock3,
  ember: LockKeyhole,
  grove: ChartNoAxesColumn,
  orbit: TableProperties,
  quarry: Archive,
  delta: FileDiff,
  echo: Files,
  frost: History,
  harbor: ShieldCheck,
  iris: Users,
  kepler: Radio,
  summit: Mountain,
};

function ProgressSummary({
  items,
  state,
}: {
  items: LabMachine[];
  state: MachineStatus;
}) {
  const { activity, total_flags, completed_machines, total_machines } =
    state.labs;
  const captured = state.solves.length;
  const percent = Math.round((100 * captured) / total_flags);
  const submissions = activity.reduce((n, a) => n + a.submissions, 0);
  return (
    <section className="lab-summary panel" aria-label="Lab progress">
      <div className="row">
        <div className="lab-ring" aria-hidden="true">
          <svg viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="31" />
            <circle
              cx="36"
              cy="36"
              r="31"
              pathLength="100"
              strokeDasharray={percent + " 100"}
            />
          </svg>
          <span>{percent}%</span>
        </div>
        <div>
          <strong>
            {captured} of {total_flags} flags captured
          </strong>
          <p>
            {completed_machines} of {total_machines} machines complete
          </p>
          <p>
            {submissions} {submissions === 1 ? "submission" : "submissions"}
          </p>
        </div>
      </div>
      {captured > 0 && (
        <details>
          <summary>Capture history</summary>
          <ol>
            {state.solves
              .slice()
              .reverse()
              .map((solve) => {
                const machine = items.find((item) => item.id === solve.machine);
                return (
                  <li key={solve.machine + solve.objective}>
                    <span>
                      <strong>{machine?.name}</strong> ·{" "}
                      {machine?.objectives[solve.objective - 1]?.[0]}
                    </span>
                    <time dateTime={solve.created_at}>
                      {new Date(solve.created_at).toLocaleDateString()}
                    </time>
                  </li>
                );
              })}
          </ol>
        </details>
      )}
    </section>
  );
}

type Props = {
  items: LabMachine[];
  state?: MachineStatus;
  pending: boolean;
  error: string;
  start: (machine: LabMachine, accepted: boolean) => void;
};

export function LabCatalog({ items, state, pending, error, start }: Props) {
  const [accepted, setAccepted] = useState(false);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [filter, setFilter] = useState("");
  const search = query.trim().toLowerCase();
  const machines = items.map((item) => {
    const solved =
      state?.solves
        .filter((r) => r.machine === item.id)
        .map((r) => r.objective) ?? [];
    const activity = state?.labs.activity.find((r) => r.machine === item.id);
    const status =
      solved.length === item.objectives.length
        ? "Complete"
        : solved.length || activity
          ? "In progress"
          : "Not started";
    return { item, solved, activity, status };
  });
  const visible = machines.filter(
    ({ item, status }) =>
      (!level || level === item.level) &&
      (!filter || filter === status) &&
      [
        item.name,
        item.topic,
        item.brief,
        ...item.objectives.map(([name]) => name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );
  // Put the most recently attempted unfinished machine first.
  const resume = state?.labs.activity.find((entry) =>
    machines.some(
      ({ item, status }) =>
        item.id === entry.machine && status === "In progress",
    ),
  );
  const recent = visible.findIndex(({ item }) => item.id === resume?.machine);
  if (recent > 0) visible.unshift(visible.splice(recent, 1)[0]);

  return (
    <>
      <div className="lab-top">
        <div className="lab-heading">
          <h1>Linux machines</h1>
          <p>
            Start a Linux machine in your browser, follow the clues in its
            terminal, and submit the flags you find.
          </p>
          <div className="lab-specs">
            <span>
              <Clock3 size={15} /> {state?.minutes ?? 20} min per session
            </span>
            <span>
              <WifiOff size={15} /> No network
            </span>
            {!state && (
              <span>
                <Flag size={15} />{" "}
                {items.reduce((n, i) => n + i.objectives.length, 0)} flags
              </span>
            )}
          </div>
        </div>
        {state ? (
          <ProgressSummary items={items} state={state} />
        ) : (
          <div className="lab-signin">
            <Button asChild>
              <Link href="/login?next=labs">
                Log in to Labs <ArrowRight size={15} />
              </Link>
            </Button>
            <p className="fine">
              Sign in to start a machine and save progress.
            </p>
          </div>
        )}
      </div>
      {state && !state.enabled && (
        <p className="lab-access" role="status">
          Machines are disabled on this installation. Guided practice is
          available below.
        </p>
      )}
      {error && <Problem text={error} />}
      <div className="lab-filters">
        <label className="search-field">
          <Search size={16} />
          <input
            type="search"
            placeholder="Find a machine or skill"
            aria-label="Search machines"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Difficulty"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        >
          <option value="">All levels</option>
          {["Beginner", "Intermediate", "Advanced"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {state && (
          <select
            aria-label="Machine progress"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All progress</option>
            {["Not started", "In progress", "Complete"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
        <div className="lab-results">
          <span className="fine" role="status">
            {visible.length} of {items.length} machines
          </span>
          {(level || query || filter) && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setQuery("");
                setFilter("");
                setLevel("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>
      {visible.length === 0 && (
        <p className="lab-empty panel">
          No machines match your filters. Try a different name or skill.
        </p>
      )}
      <div className="lab-catalog">
        {visible.length > 0 && state?.enabled && (
          <label className="lab-access check-line">
            <input
              id="lab-policy"
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            <span>
              I’ll work only inside my assigned VM and follow the{" "}
              <Link href="/acceptable-use" target="_blank">
                acceptable use policy
              </Link>
              .
            </span>
          </label>
        )}
        {visible.map(({ item, solved, activity, status }) => {
          const Icon = icons[item.id] ?? Boxes;
          const complete = status === "Complete";
          const continuing = status === "In progress";
          const action = complete
            ? "Review"
            : continuing
              ? "Continue"
              : "Start";
          return (
            <article key={item.id} className="machine-row">
              <details>
                <summary>
                  <span className="machine-name">
                    <Icon size={21} strokeWidth={1.6} />
                    <span>
                      <strong>{item.name}</strong>
                      <span>{item.topic}</span>
                    </span>
                  </span>
                  <span className="lab-level">
                    <span
                      className="level-bars"
                      data-level={item.level}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                    </span>
                    {item.level}
                  </span>
                  <span
                    className={"machine-count" + (complete ? " success" : "")}
                  >
                    {complete ? <CircleCheck size={15} /> : <Flag size={14} />}
                    {state
                      ? solved.length +
                        " / " +
                        item.objectives.length +
                        " flags"
                      : item.objectives.length + " challenges"}
                  </span>
                  <ChevronDown className="machine-expand" size={17} />
                </summary>
                <div className="machine-challenges">
                  <p>{item.brief}</p>
                  <ol>
                    {item.objectives.map(([title], i) => (
                      <li key={title} className="row">
                        {solved.includes(i + 1) ? (
                          <Check
                            size={15}
                            className="success"
                            aria-label="Captured"
                          />
                        ) : (
                          <Flag size={14} />
                        )}
                        {title}
                      </li>
                    ))}
                  </ol>
                  {activity && (
                    <p className="fine">
                      {activity.starts}{" "}
                      {activity.starts === 1 ? "start" : "starts"} ·{" "}
                      {activity.submissions}{" "}
                      {activity.submissions === 1
                        ? "submission"
                        : "submissions"}{" "}
                      · Last played{" "}
                      <time dateTime={activity.updated_at}>
                        {new Date(activity.updated_at).toLocaleDateString()}
                      </time>
                    </p>
                  )}
                </div>
              </details>
              {state?.enabled && (
                <Button
                  className="machine-launch"
                  size="small"
                  aria-label={action + " " + item.name}
                  variant={continuing ? "primary" : "secondary"}
                  disabled={pending || !accepted}
                  onClick={() => start(item, accepted)}
                >
                  {action}
                  {complete ? (
                    <RotateCcw size={14} />
                  ) : (
                    <ArrowRight size={14} />
                  )}
                </Button>
              )}
            </article>
          );
        })}
      </div>
      <p className="fine row lab-boundary">
        <ShieldCheck size={17} /> Each VM uses 128 MiB of guest memory. Starting
        a new session restores the exercise files and keeps your captured
        challenges.
      </p>
    </>
  );
}
