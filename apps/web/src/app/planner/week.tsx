import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@shared/ui/primitives";
import {
  formatDay,
  minDay,
  maxDay,
  monthStart,
  monthGrid,
  offset,
  type Planned,
} from "./calendar";

export function PlanCalendar({
  monthView,
  anchor,
  items,
  onMove,
  today,
  dates,
  weekly,
  minutes,
  filter,
  changeWeek,
  setFilter,
}: {
  monthView: boolean;
  anchor: string;
  items: Planned[];
  onMove: (day: string) => void;
  today: string;
  dates: string[];
  weekly: Planned[];
  minutes: number;
  filter: string | null;
  changeWeek: (day: string) => void;
  setFilter: (day: string | null) => void;
}) {
  const days = monthView ? monthGrid(anchor) : dates;
  const visible = monthView
    ? items.filter((item) => item.day.slice(0, 7) === anchor.slice(0, 7))
    : weekly;
  const [week] = dates;
  const end = dates[6];
  return (
    <section
      className="panel calendar-panel"
      aria-label={monthView ? "Monthly calendar" : "Weekly calendar"}
    >
      <div className="split plan-week">
        <h2 aria-live="polite">
          {monthView ? (
            formatDay(anchor, { month: "long", year: "numeric" })
          ) : (
            <>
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
            </>
          )}
        </h2>
        <div className="row">
          <Button
            variant="secondary"
            size="small"
            onClick={() => changeWeek(today)}
          >
            {monthView ? "This month" : "This week"}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={monthView ? "Previous month" : "Previous week"}
            disabled={
              monthView
                ? anchor.slice(0, 7) <= minDay.slice(0, 7)
                : week <= minDay
            }
            onClick={() =>
              changeWeek(monthView ? monthStart(anchor, -1) : offset(week, -7))
            }
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={monthView ? "Next month" : "Next week"}
            disabled={
              monthView
                ? anchor.slice(0, 7) >= maxDay.slice(0, 7)
                : end >= maxDay
            }
            onClick={() =>
              changeWeek(monthView ? monthStart(anchor, 1) : offset(week, 7))
            }
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className={monthView ? "plan-dates plan-month" : "plan-dates"}>
        {monthView &&
          dates.map((day) => (
            <span className="month-weekday" key={"head" + day}>
              {formatDay(day, { weekday: "short" })}
            </span>
          ))}
        {days.map((day) => {
          if (monthView && day.slice(0, 7) !== anchor.slice(0, 7))
            return <span key={day} />;
          const scheduled = visible.filter((i) => i.day === day);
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
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes("application/x-plan"))
                  event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                onMove(day);
              }}
              onClick={() => setFilter(filter === day ? null : day)}
            >
              {!monthView && weekday} <strong>{number}</strong>{" "}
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
          {visible.length} scheduled ·{" "}
          {monthView
            ? visible.reduce((sum, i) => sum + i.lesson.minutes, 0)
            : minutes}{" "}
          min estimated
        </span>
        <span>{visible.filter((i) => i.completed_at).length} completed</span>
      </div>
    </section>
  );
}
