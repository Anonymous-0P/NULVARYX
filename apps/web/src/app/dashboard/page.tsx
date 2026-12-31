"use client";
import { useState, type ReactNode, Fragment } from "react";
import {
  Customize,
  tabs,
  usePreferences,
  type Widget,
} from "@/components/workspace-preferences";
import { ActivitySummary } from "@/app/activity/summary";
import { SkillProgress } from "./skill-progress";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Flame,
  Layers3,
  Route,
  Star,
  Trophy,
  Zap,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import { Protected } from "@/components/auth";
import { PathArt } from "@/components/paths";
import {
  usePaths,
  useStudyPlan,
  type Person,
  type Progress,
  type Summary,
  errorText,
} from "@/lib/api";

function StarProgress({
  data,
  lessons,
}: {
  data: Progress;
  lessons: Summary[];
}) {
  const total = Object.values(data.game_counts).reduce((n, c) => n + c, 0);
  if (!total) return null;
  const remaining = (id: string) =>
    data.stars.filter((s) => s.lesson_id === id).length < data.game_counts[id];
  const next =
    data.records.find((r) => remaining(r.lesson_id))?.lesson_id ??
    lessons.find((l) => remaining(l.id))?.id;
  return (
    <section className="unit panel">
      <h2 className="row">
        <Star />
        Concept games
      </h2>
      <p>
        {data.stars.length} of {total} stars earned
      </p>
      <progress
        aria-label="Concept stars"
        value={data.stars.length}
        max={total}
      />
      {next ? (
        <Link className="text-link" href={"/learn/" + next + "#games"}>
          {data.stars.length ? "Continue games" : "Play a game"}{" "}
          <ArrowRight size={15} />
        </Link>
      ) : (
        <p className="fine">
          Every concept solved. Replay any lesson to practice.
        </p>
      )}
    </section>
  );
}

function LabProgress({ data }: { data: Progress }) {
  return (
    <section className="unit panel">
      <h2 className="row">
        <Layers3 />
        Linux machines
      </h2>
      <p>
        {data.machine_solves.length} of {data.labs.total_flags} flags captured
      </p>
      <progress
        aria-label="Lab flags captured"
        value={data.machine_solves.length}
        max={data.labs.total_flags}
      />
      <p className="fine">
        {data.labs.completed_machines} of {data.labs.total_machines} machines
        completed
      </p>
      <Link className="text-link" href="/labs">
        Open Labs <ArrowRight size={15} />
      </Link>
    </section>
  );
}

function Dashboard({ user, data }: { user: Person; data: Progress }) {
  const paths = usePaths();
  const plan = useStudyPlan(user);
  const preferences = usePreferences(user);
  const [selected, setTab] = useState<string>();
  const tab = selected ?? tabs[preferences.data?.start_tab ?? "path"];
  if (paths.error)
    return (
      <Problem text={errorText(paths.error)} retry={() => paths.refetch()} />
    );
  if (!paths.data) return <Loading />;
  const active = paths.data.find((p) => p.id === user.path_id);
  const all = paths.data.flatMap((p) => p.lessons);
  if (!active || !data.profile)
    return (
      <div className="wrap page intro">
        <h1>Find your starting point</h1>
        <p>Get a personal roadmap in three steps.</p>
        <Button asChild>
          <Link href="/onboarding">
            Set up my path <ArrowRight size={16} />
          </Link>
        </Button>
        {data.stars.length > 0 && (
          <div className="mt-8">
            <StarProgress data={data} lessons={all} />
          </div>
        )}
        {(data.labs.activity.length > 0 || data.machine_solves.length > 0) && (
          <div className="mt-8">
            <LabProgress data={data} />
          </div>
        )}
      </div>
    );
  const records = data.records;
  const done = new Set(
    records.filter((r) => r.completed_at).map((r) => r.lesson_id),
  );
  const passed = active.lessons.filter((l) => done.has(l.id)).length;
  const recent = records.find(
    (r) => !r.completed_at && active.lessons.some((l) => l.id === r.lesson_id),
  );
  const resume = active.lessons.find((l) => l.id === recent?.lesson_id);
  const next = resume ?? active.lessons.find((l) => !done.has(l.id));
  const percent = Math.round((100 * passed) / active.lessons.length);
  const lookup = (id: string) => all.find((l) => l.id === id);
  const lessons =
    tab === "My path"
      ? active.lessons
      : (tab === "Bookmarks" ? data.bookmarks : records.map((r) => r.lesson_id))
          .map(lookup)
          .filter((l): l is Summary => !!l);
  const completed = records
    .filter((r) => r.completed_at)
    .sort((a, b) => Date.parse(b.completed_at!) - Date.parse(a.completed_at!));
  const latest = completed.length ? lookup(completed[0].lesson_id) : undefined;
  const target = plan.data?.items.find(
    (i) => !i.completed_at && lookup(i.lesson_id),
  );
  const today = data.week.at(-1)?.date;
  const widgets: Record<Widget, ReactNode> = {
    study: (
      <div className="panel unit">
        <h3 className="row">
          <CalendarDays />
          Study activity
        </h3>
        <div className="week">
          {data.week.map((d) => {
            const date = new Date(d.date + "T12:00Z");
            return (
              <div
                key={d.date}
                aria-label={d.date + " · " + d.attempts + " attempts"}
                title={d.date + " · " + d.attempts + " attempts"}
              >
                {date.toLocaleDateString("en", {
                  weekday: "short",
                  timeZone: "UTC",
                })}
                <span className={d.attempts ? "practiced" : ""}>
                  {d.attempts ? <Check size={16} /> : date.getUTCDate()}
                </span>
              </div>
            );
          })}
        </div>
        <p className="fine">
          {data.week.reduce((n, d) => n + d.attempts, 0)} checks attempted in 7
          days · UTC
        </p>
        <div className="goal">
          <strong>Weekly goal · {data.profile.hours}h</strong>
          <p>{data.profile.goal}</p>
          {target && today && (
            <p className="fine">
              {target.day < today
                ? "Overdue"
                : target.day === today
                  ? "Due today"
                  : "Up next"}{" "}
              · <time dateTime={target.day}>{target.day}</time>
              <br />
              <Link href={"/learn/" + target.lesson_id}>
                {lookup(target.lesson_id)?.title}
              </Link>
            </p>
          )}
          <div className="actions">
            <Link href="/planner" className="text-link">
              {target ? "Manage schedule" : "Schedule lessons"}{" "}
              <ArrowRight size={14} />
            </Link>
            <Link href="/onboarding" className="text-link">
              Edit goal
            </Link>
          </div>
        </div>
      </div>
    ),
    games: <StarProgress data={data} lessons={[...active.lessons, ...all]} />,
    labs: <LabProgress data={data} />,
    record: (
      <div className="panel unit">
        <h3 className="row">
          <Trophy />
          Learning record
        </h3>
        <div className="record split">
          <span>Checks passed</span>
          <strong>{done.size}</strong>
        </div>
        <div className="record split">
          <span>Attempts</span>
          <strong>{data.attempts}</strong>
        </div>
        <p className="fine">
          {latest
            ? "Last achievement · " + latest.title
            : "Pass your first knowledge check to earn 100 XP."}
        </p>
        <Link className="text-link" href="/report">
          View report <ArrowRight size={15} />
        </Link>
      </div>
    ),
    activity: <ActivitySummary user={user} />,
    skills: <SkillProgress user={user} />,
  };
  return (
    <div className="wrap page dashboard">
      <div className="dash-intro split">
        <h1>
          {records.length ? "Welcome back, " : "Welcome, "}
          {user.name.split(" ")[0]}.
        </h1>
        <div className="row totals">
          <span>
            <Zap />
            {data.xp} XP
          </span>
          <span>
            <Flame />
            {data.streak}-day streak
          </span>
          <Customize user={user} />
        </div>
      </div>
      <div className="dash-grid">
        <section>
          <div className={"panel next-lesson path-card " + active.id}>
            <PathArt id={active.id} />
            <div className="stack">
              <div className="row small-label">
                {next ? <BookOpen size={16} /> : <Trophy size={16} />}
                {next
                  ? resume
                    ? "Continue learning"
                    : "Up next"
                  : "Path complete"}
              </div>
              <h2>{next?.title ?? active.title}</h2>
              <p>
                {next ? (
                  <>
                    {active.title} <span> · </span>
                    {next.minutes} min
                  </>
                ) : (
                  "You passed every knowledge check on this path."
                )}
              </p>
              <div>
                <Button asChild>
                  <Link href={next ? "/learn/" + next.id : "/paths"}>
                    {next
                      ? resume
                        ? "Resume lesson"
                        : "Start lesson"
                      : "Explore another path"}
                    <ArrowRight size={16} />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
          <div className="tab-list path-tabs">
            {["My path", "Bookmarks", "Recent"].map((t, i) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                aria-pressed={tab === t}
              >
                {
                  [
                    <Route key="path" />,
                    <Bookmark key="save" />,
                    <Clock3 key="time" />,
                  ][i]
                }
                {t}
              </button>
            ))}
          </div>
          {tab === "My path" && (
            <div className="stack path-summary">
              <div className="split">
                <h3>{active.title}</h3>
                <Link className="text-link" href="/paths">
                  Change path
                </Link>
              </div>
              <progress
                max={100}
                value={percent}
                aria-label="Current path progress"
              />
              <div className="split fine">
                <span>
                  {passed} of {active.lessons.length} modules complete
                </span>
                <span>{percent}%</span>
              </div>
            </div>
          )}
          <div className="lesson-list">
            {lessons.map((l, i) => (
              <Link key={l.id} href={"/learn/" + l.id}>
                <span className={"order " + (done.has(l.id) ? "done" : "")}>
                  {done.has(l.id) ? (
                    <Check size={18} />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <div>
                  <strong>{l.title}</strong>
                  <p>
                    {done.has(l.id)
                      ? "Completed"
                      : records.some((r) => r.lesson_id === l.id)
                        ? "In progress"
                        : "Lesson"}{" "}
                    · {l.minutes} min
                    {data.game_counts[l.id] > 0 && (
                      <>
                        {" "}
                        ·{" "}
                        {data.stars.filter((s) => s.lesson_id === l.id).length}/
                        {data.game_counts[l.id]} stars
                      </>
                    )}
                  </p>
                </div>
                <ChevronRight size={17} />
              </Link>
            ))}
            {lessons.length === 0 && (
              <p className="empty">
                {tab === "Bookmarks"
                  ? "Select the bookmark in a lesson to save it here."
                  : "Open a lesson to start your history."}
              </p>
            )}
          </div>
        </section>
        <aside className="study-sidebar">
          {preferences.isPending ? (
            <Loading label="Loading layout�" />
          ) : (
            (
              preferences.data?.widgets ?? (Object.keys(widgets) as Widget[])
            ).map((key) => <Fragment key={key}>{widgets[key]}</Fragment>)
          )}
          {!user.verified && (
            <div className="unit verification">
              <h3>Verify your email</h3>
              <p>Use the link sent to {user.email} to confirm your account.</p>
              <Link href="/settings" className="text-link">
                Manage verification <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
export default function Page() {
  return (
    <Protected>
      {(user, data) => <Dashboard key={user.id} user={user} data={data} />}
    </Protected>
  );
}
