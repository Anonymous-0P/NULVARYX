import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@shared/ui/primitives";
import {
  formatDay,
  minDay,
  maxDay,
  monday,
  offset,
  type Planned,
} from "./calendar";

export function Week({
  today,
  dates,
  weekly,
  minutes,
  filter,
  changeWeek,
  setFilter,
}: {
  today: string;
  dates: string[];
  weekly: Planned[];
  minutes: number;
  filter: string | null;
  changeWeek: (day: string) => void;
  setFilter: (day: string | null) => void;
}) {
  const [week] = dates;
  const end = dates[6];
  return (
    <section className="panel calendar-panel" aria-label="Weekly calendar">
      <div className="split plan-week">
        <h2 aria-live="polite">
          {formatDay(week, {
            month: "short",
            day: "numeric",
            ...(week.slice(0, 4) !== end.slice(0, 4)
              ? { year: "numeric" }
              : {}),
          })}{" "}
          –{" "}
          {formatDay(end, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </h2>
        <div className="row">
          <Button
            variant="secondary"
            size="small"
            onClick={() => changeWeek(monday(today))}
          >
            This week
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous week"
            disabled={week <= minDay}
            onClick={() => changeWeek(offset(week, -7))}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next week"
            disabled={end >= maxDay}
            onClick={() => changeWeek(offset(week, 7))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="plan-dates">
        {dates.map((day) => {
          const scheduled = weekly.filter((i) => i.day === day);
          const weekday = formatDay(day, { weekday: "short" });
          const number = Number(day.slice(-2));
          const month = formatDay(day, { month: "long", year: "numeric" });
          const detail = month + ", " + scheduled.length + " scheduled";
          return (
            <button
              key={day}
              title={weekday + " " + number + " " + detail}
              disabled={day < minDay || day > maxDay}
              aria-pressed={filter === day}
              aria-current={day === today ? "date" : undefined}
              onClick={() => setFilter(filter === day ? null : day)}
            >
              {weekday} <strong>{number}</strong>{" "}
              <span className="sr-only">{detail}</span>
              <span aria-hidden="true">
                {scheduled.slice(0, 3).map((i) => (
                  <i
                    key={i.lesson_id}
                    className={i.completed_at ? "finished" : ""}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="split fine plan-total">
        <span>
          {weekly.length} scheduled · {minutes} min estimated
        </span>
        <span>{weekly.filter((i) => i.completed_at).length} completed</span>
      </div>
    </section>
  );
}
