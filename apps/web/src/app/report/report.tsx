"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  CircleCheck,
  Flag,
  Layers3,
  Printer,
  RotateCcw,
  Star,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import { Protected } from "@/components/auth";
import { api, errorText, type Progress } from "@/lib/api";

type Score = { score: number; total: number; created_at: string };
type Checks = {
  lesson_id: string;
  title: string;
  attempts: number;
  recent: Score[];
};

const date = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const weekday = new Intl.DateTimeFormat("en", {
  weekday: "short",
  timeZone: "UTC",
});

function Activity({ week }: Pick<Progress, "week">) {
  const peak = Math.max(1, ...week.map((d) => d.attempts));
  const attempts = week.reduce((sum, d) => sum + d.attempts, 0);
  const completions = week.reduce((sum, d) => sum + d.completions, 0);
  return (
    <section className="report-activity">
      <h2>Last 7 days</h2>
      <p>
        {attempts} {attempts === 1 ? "attempt" : "attempts"} · {completions}{" "}
        {completions === 1 ? "lesson" : "lessons"} completed
      </p>
      <ol aria-label="Daily check attempts in UTC">
        {week.map((day) => (
          <li key={day.date}>
            <span className="sr-only">
              {day.date} · {day.attempts} attempts
            </span>
            <span aria-hidden="true">{day.attempts}</span>
            <span
              className="report-bar"
              style={{ height: (day.attempts / peak) * 74 }}
            />
            <time dateTime={day.date} aria-hidden="true">
              {weekday.format(new Date(day.date))}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Practice({ progress }: { progress: Progress }) {
  const { labs, machine_solves, game_counts, stars } = progress;
  const totalStars = Object.values(game_counts).reduce((n, c) => n + c, 0);
  return (
    <section className="report-practice">
      <h2>Practice</h2>
      <p>Games and labs are tracked separately from lesson credit.</p>
      <dl>
        <div className="split">
          <dt className="row">
            <Star />
            Concept stars
          </dt>
          <dd>
            {stars.length} / {totalStars}
          </dd>
        </div>
        <div className="split">
          <dt className="row">
            <Flag />
            Lab flags
          </dt>
          <dd>
            {machine_solves.length} / {labs.total_flags}
          </dd>
        </div>
        <div className="split">
          <dt className="row">
            <Layers3 />
            Machines completed
          </dt>
          <dd>
            {labs.completed_machines} / {labs.total_machines}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function ReviewQueue({
  checks,
  completed,
}: {
  checks: Checks[];
  completed: Set<string>;
}) {
  const queue = checks.filter(({ recent: [last] }) => last.score < last.total);
  return (
    <section className="panel report-review" aria-labelledby="review-heading">
      <h2 id="review-heading" className="row">
        {!checks.length || queue.length ? <RotateCcw /> : <CircleCheck />}
        Review queue
      </h2>
      {queue.length ? (
        <>
          <p>
            Pass the check to clear a lesson from this list. You keep any credit
            already earned.
          </p>
          <ul>
            {queue.map(({ lesson_id, title, recent: [latest] }) => (
              <li key={lesson_id}>
                <Link className="split" href={"/learn/" + lesson_id}>
                  <div>
                    <strong>{title}</strong>
                    <p className="fine">
                      Latest score {latest.score}/{latest.total}
                      {completed.has(lesson_id) && " · Previously passed"}
                    </p>
                  </div>
                  <span className="row">
                    Review <ArrowRight size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p>
            {checks.length
              ? "You passed the latest check in every lesson you attempted."
              : "After your first knowledge check, any lesson with a missed question will appear here."}
          </p>
          <Link className="text-link" href="/academy">
            Explore lessons <ArrowRight size={16} />
          </Link>
        </>
      )}
    </section>
  );
}

function History({ checks }: { checks: Checks[] }) {
  return (
    <section className="report-history" aria-labelledby="history-heading">
      <h2 id="history-heading">Check history</h2>
      <p>
        {checks.length
          ? "Up to five scores per lesson, from oldest to newest. A full score earns a pass."
          : "Your scores will appear here after your first attempt."}
      </p>
      <ul>
        {checks.map(({ lesson_id, title, recent, attempts }) => (
          <li className="split" key={lesson_id}>
            <div>
              <h3>{title}</h3>
              <p className="fine">
                {attempts} {attempts === 1 ? "attempt" : "attempts"} · Latest{" "}
                <time dateTime={recent[0].created_at}>
                  {date.format(new Date(recent[0].created_at))}
                </time>
              </p>
            </div>
            <ol className="row" aria-label={"Scores for " + title}>
              {recent
                .slice()
                .reverse()
                .map(({ score, total }, i) => (
                  <li key={i} className={score === total ? "success" : ""}>
                    {score === total && <Check size={14} aria-hidden="true" />}
                    {score}/{total}
                    <span className="sr-only">
                      {score === total ? " passed" : " missed questions"}
                    </span>
                  </li>
                ))}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Report({ userId, progress }: { userId: string; progress: Progress }) {
  const checks = useQuery({
    queryKey: ["progress", userId, "checks"],
    queryFn: () => api<Checks[]>("progress/checks"),
    staleTime: 0,
  });
  if (checks.error)
    return (
      <Problem text={errorText(checks.error)} retry={() => checks.refetch()} />
    );
  if (!checks.data) return <Loading label="Loading check history…" />;
  const completed = new Set(
    progress.records.filter((r) => r.completed_at).map((r) => r.lesson_id),
  );
  return (
    <article className="wrap page learning-report">
      <div className="split report-heading">
        <div>
          <span className="report-imprint">NULVARYX</span>
          <h1>Learning report</h1>
          <p>
            All paths · Through {date.format(new Date(progress.week[6].date))}{" "}
            UTC
          </p>
        </div>
        <Button onClick={() => window.print()}>
          <Printer size={17} /> Print or save PDF
        </Button>
      </div>
      <dl className="report-summary">
        <div>
          <dt>Lessons completed</dt>
          <dd>{completed.size}</dd>
        </div>
        <div>
          <dt>Check attempts</dt>
          <dd>{progress.attempts}</dd>
        </div>
        <div>
          <dt>XP earned</dt>
          <dd>{progress.xp}</dd>
        </div>
      </dl>
      <div className="report-columns">
        <div>
          <ReviewQueue checks={checks.data} completed={completed} />
          <History checks={checks.data} />
        </div>
        <div>
          <Activity week={progress.week} />
          <Practice progress={progress} />
        </div>
      </div>
    </article>
  );
}

export function LearningReport() {
  return (
    <Protected>
      {(user, progress) => <Report userId={user.id} progress={progress} />}
    </Protected>
  );
}
