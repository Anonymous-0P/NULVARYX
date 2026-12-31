import test from "node:test";
import assert from "node:assert/strict";
import {
  calendarText,
  monday,
  monthStart,
  monthGrid,
  offset,
} from "../../apps/web/src/app/planner/calendar.ts";

test("planner weeks and dates cross years, leap days and daylight changes in UTC", () => {
  assert.equal(monday("2027-01-03"), "2026-12-28");
  assert.equal(monday("2027-01-04"), "2027-01-04");
  assert.equal(offset("2028-03-01", -1), "2028-02-29");
  assert.equal(offset("2027-03-14", 1), "2027-03-15");
});

test("monthly planner includes full weeks and handles short months and year changes", () => {
  assert.equal(monthStart("2028-01-31", 1), "2028-02-01");
  assert.equal(monthStart("2028-01-31", -1), "2027-12-01");
  assert.equal(monthStart("2028-12-01", 1), "2029-01-01");
  const days = monthGrid("2028-02-15");
  assert.equal(days[0], "2028-01-31");
  assert.equal(days.at(-1), "2028-03-05");
  assert.equal(days.filter((day) => day.startsWith("2028-02")).length, 29);
  assert.equal(monthGrid("2027-02-01").length, 28);
  assert.equal(monthGrid("2027-05-01").length, 42);
});

test("calendar exports preserve UTF-8 text without introducing event properties", () => {
  const title = "📚".repeat(24) + " A,B;C\\D\r\nATTENDEE:example";
  const entry = { day: "2028-02-29", lesson: { title, minutes: 12 } };
  const output = calendarText([entry]);
  const lines = output.split("\r\n");
  assert.ok(lines.every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(lines.includes("DTSTART;VALUE=DATE:20280229"));
  assert.ok(!lines.some((line) => line.startsWith("ATTENDEE:")));
  assert.ok(
    output
      .replaceAll("\r\n ", "")
      .includes(
        "SUMMARY:" + "📚".repeat(24) + " A\\,B\\;C\\\\D\\nATTENDEE:example\r\n",
      ),
  );
  assert.ok(output.endsWith("END:VCALENDAR\r\n"));
});
