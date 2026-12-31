"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import {
  usePreferences,
  type Preferences,
} from "@/components/workspace-preferences";
import { Protected } from "@/components/auth";
import {
  errorText,
  useData,
  usePaths,
  useStudyPlan,
  type Person,
  type Progress,
  type Summary,
} from "@/lib/api";
import {
  downloadCalendar,
  formatDay,
  minDay,
  maxDay,
  monday,
  offset,
  type Planned,
} from "./calendar";
import { PlanCalendar } from "./week";

import { PlanEditor, type Edit } from "./plan-editor";

function Planner({ user, data }: { user: Person; data: Progress }) {
  const plan = useStudyPlan(user);
  const catalog = useData<Summary[]>("lessons");
  const paths = usePaths();
  const cache = useQueryClient();
  const today = data.week[data.week.length - 1].date;
  const prefs = usePreferences(user);
  const [view, setView] = useState<Preferences["calendar_view"]>();
  const [anchor, setAnchor] = useState(today);
  const [dragged, setDragged] = useState<Summary | null>(null);
  const [scope, setScope] = useState("all");
  const monthView = (view ?? prefs.data?.calendar_view) === "month";
  const week = monday(anchor);
  const [filter, setFilter] = useState<string | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const failed = [plan, catalog, paths].find((q) => q.error);
  if (failed)
    return (
      <div className="wrap page">
        <Problem
          text={errorText(failed.error)}
          retry={() => failed.refetch()}
        />
      </div>
    );
  if (!plan.data || !catalog.data || !paths.data)
    return <Loading label="Opening your study plan…" />;

  const path = paths.data.find((p) => p.id === user.path_id);
  const lessons = new Map(
    [...(path?.lessons ?? []), ...catalog.data].map((l) => [l.id, l]),
  );
  const items = plan.data.items.flatMap((i) => {
    const lesson = lessons.get(i.lesson_id);
    return lesson ? [{ ...i, lesson }] : [];
  });
  const booked = new Set(items.map((i) => i.lesson_id));
  const passed = new Set(
    data.records.filter((r) => r.completed_at).map((r) => r.lesson_id),
  );
  const available = [...lessons.values()].filter(
    (l) => !booked.has(l.id) && !passed.has(l.id),
  );
  const dates = Array.from({ length: 7 }, (_, i) => offset(week, i));
  const weekly = items.filter((i) => dates.includes(i.day));
  const minutes = weekly.reduce((n, i) => n + i.lesson.minutes, 0);
  const target = data.profile ? data.profile.hours * 60 : 0;
  const visible = items.filter((i) => {
    if (filter) return i.day === filter;
    if (scope === "overdue") return !i.completed_at && i.day < today;
    if (scope === "upcoming") return !i.completed_at && i.day >= today;
    if (scope === "done") return !!i.completed_at;
    return true;
  });
  const upcoming = items.filter((i) => !i.completed_at && i.day >= today);
  const open = visible.filter((i) => !i.completed_at);
  const complete = visible.filter((i) => i.completed_at);
  const defaultDay =
    filter ??
    (dates.includes(today) &&
    (!monthView || today.slice(0, 7) === anchor.slice(0, 7))
      ? today
      : anchor);
  function changeWeek(start: string) {
    setAnchor(start < minDay ? minDay : start > maxDay ? maxDay : start);
    setMessage("");
    setFilter(null);
  }
  function show(action: Edit) {
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setMessage("");
    setEdit(action);
  }
  function close() {
    setEdit(null);
    requestAnimationFrame(() =>
      (trigger.current?.isConnected
        ? trigger.current
        : heading.current
      )?.focus(),
    );
  }
  async function saved(day: string, notice: string) {
    await Promise.all(
      ["study-plan", "notifications"].map((key) =>
        cache.invalidateQueries({ queryKey: ["progress", user.id, key] }),
      ),
    );
    if (edit?.mode !== "remove") {
      setScope("all");
      setAnchor(day);
      setFilter(filter ? day : null);
    }
    setMessage(notice);
    close();
  }
  function row({ lesson, day, completed_at }: Planned) {
    const status = completed_at
      ? "Completed"
      : day < today
        ? "Overdue"
        : day === today
          ? "Due today"
          : "Planned";
    return (
      <li key={lesson.id} className="plan-row">
        <time
          dateTime={day}
          draggable={!completed_at}
          title={
            completed_at ? undefined : "Drag to another date or use Reschedule"
          }
          onDragStart={(e) => {
            e.dataTransfer.setData("application/x-plan", lesson.id);
            e.dataTransfer.effectAllowed = "move";
            setDragged(lesson);
          }}
          onDragEnd={() => setDragged(null)}
        >
          {formatDay(day, { month: "short" })}
          <b>{Number(day.slice(-2))}</b>
        </time>
        <div>
          <Link href={"/learn/" + lesson.id}>
            {lesson.title}
            <ArrowRight size={14} />
          </Link>
          <p className="fine">
            <span data-status={status}>
              {completed_at && <CheckCircle2 size={13} />}
              {status}
            </span>{" "}
            · {lesson.minutes} min · {day.slice(0, 4)}
          </p>
        </div>
        <div className="plan-tools">
          {!completed_at && (
            <Button
              variant="ghost"
              size="icon"
              title="Reschedule"
              aria-label={"Reschedule " + lesson.title}
              onClick={() => show({ mode: "move", lesson, day })}
            >
              <Pencil />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            title="Remove from plan"
            aria-label={"Remove " + lesson.title + " from plan"}
            onClick={() => show({ mode: "remove", lesson, day })}
          >
            <Trash2 />
          </Button>
        </div>
      </li>
    );
  }

  return (
    <div className="wrap page planner">
      <div className="split plan-head">
        <div>
          <h1>Study planner</h1>
          <p>Set lesson dates and track your weekly workload.</p>
        </div>
        <Button
          onClick={() => show({ mode: "add", lesson: available[0] })}
          disabled={!available.length}
        >
          <Plus size={18} />
          Add lesson
        </Button>
      </div>
      <div className="plan-layout">
        <div>
          <div className="split plan-view">
            <div className="row" role="group" aria-label="Calendar view">
              <button aria-pressed={!monthView} onClick={() => setView("week")}>
                Week
              </button>
              <button aria-pressed={monthView} onClick={() => setView("month")}>
                Month
              </button>
            </div>
            <button
              className="text-link"
              onClick={() => {
                setAnchor(today);
                setFilter(today);
                setScope("all");
                setMessage("");
              }}
            >
              Today&apos;s agenda
            </button>
          </div>
          <PlanCalendar
            items={items}
            monthView={monthView}
            anchor={anchor}
            onMove={(day) => {
              if (dragged) show({ mode: "move", lesson: dragged, day });
              setDragged(null);
            }}
            today={today}
            dates={dates}
            weekly={weekly}
            minutes={minutes}
            filter={filter}
            changeWeek={changeWeek}
            setFilter={(day) => {
              setMessage("");
              setFilter(day);
              setScope("all");
              if (day) setAnchor(day);
            }}
          />
          <section className="agenda">
            <div className="split">
              <h2 tabIndex={-1} ref={heading}>
                {filter
                  ? formatDay(filter, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })
                  : "All dates"}
              </h2>
              {filter ? (
                <button className="text-link" onClick={() => setFilter(null)}>
                  Show all dates <X size={15} />
                </button>
              ) : (
                <label className="field">
                  <select
                    aria-label="Filter agenda"
                    value={scope}
                    onChange={(e) => {
                      setMessage("");
                      setScope(e.target.value);
                    }}
                  >
                    <option value="all">All lessons</option>
                    <option value="overdue">Past due</option>
                    <option value="upcoming">Today and later</option>
                    <option value="done">Finished</option>
                  </select>
                </label>
              )}
            </div>
            <div role="status">
              {message && (
                <p className="notice">
                  <CheckCircle2 size={17} />
                  {message}
                </p>
              )}
            </div>
            <p className="fine agenda-help">
              Dates use UTC. Drag a date tile onto the calendar or use the
              pencil to reschedule.
            </p>
            {!visible.length && scope !== "all" ? (
              <div className="plan-empty">
                <p>No lessons match this filter.</p>
                <button className="text-link" onClick={() => setScope("all")}>
                  Show all lessons
                </button>
              </div>
            ) : visible.length === 0 ? (
              <div className="plan-empty">
                <CalendarDays size={26} />
                <h3>
                  {filter ? "No lessons on this date" : "No lessons scheduled"}
                </h3>
                <p>
                  {available.length
                    ? "Pick an unfinished lesson and set a target date."
                    : filter
                      ? "Choose another day to see your plan."
                      : "You’ve completed the available lessons."}
                </p>
                {!!available.length && (
                  <button
                    className="text-link"
                    onClick={() => show({ mode: "add", lesson: available[0] })}
                  >
                    {filter ? "Plan this day" : "Schedule your first lesson"}{" "}
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
            ) : (
              <>
                <ul>{open.map(row)}</ul>
                {complete.length > 0 && (
                  <details open={!open.length}>
                    <summary>Completed ({complete.length})</summary>
                    <ul>{complete.map(row)}</ul>
                  </details>
                )}
              </>
            )}
          </section>
        </div>
        <aside>
          <section>
            <h2>Weekly goal</h2>
            {monthView && (
              <p className="fine">
                Week of {formatDay(week, { dateStyle: "medium" })}
              </p>
            )}
            {target ? (
              <>
                <p className="goal-number">
                  {minutes} <span>of {target} min planned</span>
                </p>
                <progress
                  aria-label="Planned minutes toward weekly goal"
                  value={Math.min(minutes, target)}
                  max={target}
                />
                <p className="fine">
                  {minutes > target
                    ? minutes - target + " min over your goal. "
                    : null}
                  Estimates use lesson lengths. Actual study time may vary.
                </p>
              </>
            ) : (
              <p className="fine">
                Choose a learning path to set your weekly time goal.
              </p>
            )}
            <Link href="/onboarding" className="text-link">
              {target ? "Edit goal" : "Set up profile"} <ArrowRight size={15} />
            </Link>
          </section>
          <section>
            <h2>Suggested lessons</h2>
            <p className="fine">
              {available.length
                ? path
                  ? "Your path comes first, followed by other available lessons."
                  : "Choose a lesson from the Academy."
                : "Every available lesson is planned or complete."}
            </p>
            {available.slice(0, 3).map((lesson) => (
              <button
                className="plan-suggest"
                key={lesson.id}
                onClick={() => show({ mode: "add", lesson })}
              >
                <span>
                  <span className="sr-only">Schedule </span>
                  {lesson.title}
                  <small>{lesson.minutes} min</small>
                </span>
                <CalendarPlus size={18} />
              </button>
            ))}
          </section>
          <section>
            <h2>Calendar export</h2>
            <p className="fine">
              Download upcoming unfinished lessons as all-day events. Changes
              won’t sync automatically.
            </p>
            <Button
              variant="secondary"
              disabled={!upcoming.length}
              onClick={() => downloadCalendar(upcoming)}
            >
              <Download size={16} />
              Download .ics ({upcoming.length})
            </Button>
          </section>
        </aside>
      </div>
      {edit && (
        <PlanEditor
          edit={edit}
          choices={available}
          initialDay={defaultDay}
          onClose={close}
          onSave={saved}
        />
      )}
    </div>
  );
}

export function StudyPlanner() {
  return (
    <Protected>
      {(user, data) => <Planner key={user.id} user={user} data={data} />}
    </Protected>
  );
}
