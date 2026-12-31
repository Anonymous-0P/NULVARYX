import { useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@shared/ui/primitives";
import type { ActivityDay } from "./summary";

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", ...options });

function events(day: ActivityDay) {
  return day.attempts + day.stars + day.flags;
}

function detail(day: ActivityDay) {
  return (
    format(day.day, { dateStyle: "full" }) +
    " · " +
    day.attempts +
    " checks, " +
    day.passes +
    " passed, " +
    day.stars +
    " new stars, " +
    day.flags +
    " new flags"
  );
}

export function ActivityCalendar({ days }: { days: ActivityDay[] }) {
  const last = days.length - 1;
  const [index, setIndex] = useState(last);
  const current = days[index];
  const active = days.filter((day) => events(day) > 0).length;
  const weeks = days.filter((_, i) => i % 7 === 0);
  const weekdays = days
    .slice(0, 7)
    .map((d) => format(d.day, { weekday: "short" }));

  function move(event: KeyboardEvent<HTMLButtonElement>, from: number) {
    // The narrow layout shows each week in a row instead of a column.
    const rows = window.matchMedia("(max-width: 560px)").matches;
    const steps: Record<string, number> = {
      ArrowUp: rows ? -7 : -1,
      ArrowDown: rows ? 7 : 1,
      ArrowLeft: rows ? -1 : -7,
      ArrowRight: rows ? 1 : 7,
      Home: -from,
      End: last - from,
    };
    if (!(event.key in steps)) return;
    event.preventDefault();
    const target = Math.max(0, Math.min(last, from + steps[event.key]));
    event.currentTarget.parentElement
      ?.querySelectorAll("button")
      [target]?.focus();
  }

  return (
    <section
      className="panel activity-calendar"
      aria-labelledby="activity-calendar-title"
    >
      <div className="split">
        <h2 id="activity-calendar-title">Practice calendar</h2>
        <span className="fine">
          {active} active {active === 1 ? "day" : "days"}
        </span>
      </div>
      <p className="fine">This week and the previous 12 weeks · UTC</p>
      <div className="activity-map">
        <div className="activity-weeks" aria-hidden="true">
          {weeks.map((w, i) => {
            const date = format(w.day, { month: "short", day: "numeric" });
            return (
              <span key={w.day}>
                <span className="activity-long">{date}</span>
                <span className="activity-short">
                  {i % 4 === 0 ? date : ""}
                </span>
              </span>
            );
          })}
        </div>
        <div className="activity-weekdays" aria-hidden="true">
          {weekdays.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div
          className="activity-days"
          role="group"
          aria-label="Practice dates"
          aria-describedby="activity-instructions"
        >
          {days.map((day, i) => {
            const label = detail(day);
            return (
              <button
                key={day.day}
                type="button"
                aria-label={label}
                title={label}
                aria-current={i === last ? "date" : undefined}
                aria-pressed={index === i}
                tabIndex={i === index ? 0 : -1}
                onKeyDown={(event) => move(event, i)}
                onFocus={() => setIndex(i)}
                onClick={() => setIndex(i)}
                data-count={Math.min(events(day), 4)}
              />
            );
          })}
        </div>
      </div>
      <div className="split activity-legend fine">
        <span>Checks + new stars and flags</span>
        <span className="row">
          0{" "}
          {[0, 1, 2, 3, 4].map((count) => (
            <i key={count} data-count={count} />
          ))}{" "}
          4+
        </span>
      </div>
      <p id="activity-instructions" className="fine">
        Select a day or move with the arrow keys to inspect it.
      </p>
      <div className="activity-detail" aria-live="polite" aria-atomic="true">
        <div className="split">
          <h3>
            {format(current.day, {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </h3>
          <div className="row">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Previous day"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Next day"
              disabled={index === last}
              onClick={() => setIndex(index + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <dl>
          <div>
            <dt>Checks</dt>
            <dd>{current.attempts}</dd>
          </div>
          <div>
            <dt>Passed</dt>
            <dd>{current.passes}</dd>
          </div>
          <div>
            <dt>New stars</dt>
            <dd>{current.stars}</dd>
          </div>
          <div>
            <dt>New flags</dt>
            <dd>{current.flags}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
