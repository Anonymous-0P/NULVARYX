import type { Summary, StudyPlan } from "@/lib/api";

export type Planned = StudyPlan["items"][number] & { lesson: Summary };
export const minDay = "2000-01-01",
  maxDay = "2100-12-31";

export function formatDay(day: string, options: Intl.DateTimeFormatOptions) {
  return new Date(day).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

export function offset(day: string, count: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function monday(day: string) {
  return offset(day, -((new Date(day).getUTCDay() + 6) % 7));
}

// Fold iCalendar lines at 75 UTF-8 octets without splitting code points.
function fold(line: string) {
  const encoder = new TextEncoder();
  let result = "",
    length = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (length + size > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += char;
    length += size;
  }
  return result;
}

export function calendarText(items: Planned[]) {
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NULVARYX//Study Planner//EN",
    ...items.flatMap(({ lesson, day }) => [
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@planner.nulvaryx.local",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + day.replaceAll("-", ""),
      "SUMMARY:" +
        lesson.title.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n"),
      "DESCRIPTION:NULVARYX study plan - " + lesson.minutes + " min",
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadCalendar(items: Planned[]) {
  const blob = new Blob([calendarText(items)], {
    type: "text/calendar;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "nulvaryx-study-plan.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
