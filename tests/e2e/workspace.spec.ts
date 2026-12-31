import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { headers } from "./target";

async function student(page: Page, run: () => Promise<void>) {
  const password = randomUUID();
  const account = await page.request.post("/api/v1/auth/register", {
    headers,
    data: { email: randomUUID() + "@example.org", name: "Sam", password },
  });
  expect(account.status()).toBe(201);
  try {
    await run();
  } finally {
    expect(
      (
        await page.request.delete("/api/v1/users/me", {
          headers,
          data: { password },
        })
      ).ok(),
    ).toBeTruthy();
  }
}

async function layouts(page: Page, name: string) {
  for (const width of [1366, 320]) {
    await page.setViewportSize({ width, height: 930 });
    const mode = width === 320 ? "dark" : "light";
    if ((await page.locator("html").getAttribute("data-theme")) !== mode)
      await page
        .getByRole("button", { name: "Switch to " + mode + " mode" })
        .click();
    if (process.env.CAPTURE)
      await page.screenshot({
        path: ".local/workspace-" + name + "-" + width + ".png",
        fullPage: true,
      });
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect
      .soft(
        result.violations.map((v) => [
          v.id,
          v.nodes[0].target,
          v.nodes[0].failureSummary,
        ]),
        name + " " + width,
      )
      .toEqual([]);
    expect
      .soft(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " " + width,
      )
      .toBeTruthy();
  }
}

test("personal dashboard settings persist and reject a stale save", async ({
  page,
}) => {
  await student(page, async () => {
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await page.goto("/onboarding");
    await button("Continue").click();
    await button("See my roadmap").click();
    await button("Open dashboard").click();
    await button("Customize workspace").click();
    const form = page.getByRole("dialog");
    await form.getByRole("checkbox", { name: "Concept games" }).uncheck();
    await button("Move Linux machines up").press("Enter");
    await button("Move Linux machines up").press("Enter");
    await form.getByLabel("Dashboard opens on").selectOption("bookmarks");
    await form.getByLabel("Planner opens on").selectOption("month");
    await button("Save layout").click();
    await expect(form).toBeHidden();
    await page.reload();
    await expect(button("Bookmarks")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".study-sidebar .unit").first()).toContainText(
      "Linux machines",
    );
    await expect(
      page.getByRole("heading", { name: "Concept games" }),
    ).toHaveCount(0);
    await layouts(page, "dashboard");
    await button("Customize workspace").click();
    await expect(
      form.getByRole("checkbox", { name: "Concept games" }),
    ).not.toBeChecked();
    await page.setViewportSize({ width: 1280, height: 930 });
    const path = "/api/v1/users/me/workspace";
    const saved = await (await page.request.get(path)).json();
    expect(
      (
        await page.request.put(path, {
          headers,
          data: { ...saved, start_tab: "recent" },
        })
      ).ok(),
    ).toBeTruthy();
    await button("Reset defaults").click();
    await button("Save layout").click();
    await expect(form.getByRole("alert")).toContainText("another tab");
    await button("Load latest layout").click();
    await expect(form.getByLabel("Dashboard opens on")).toHaveValue("recent");

    await page.keyboard.press("Escape");
    await button("Open workspace sidebar").click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "Study planner" })
      .click();
    await expect(
      page.getByRole("region", { name: "Monthly calendar" }),
    ).toBeVisible();
    await button("Next month").click();
    await button("Previous month").click();
    await button("Today's agenda").click();
    await button("Plan this day").click();
    await button("Save date").click();
    await expect(page.locator(".plan-row")).toHaveCount(1);
    await button("Show all dates").click();
    await page.getByLabel("Filter agenda").selectOption("overdue");
    await expect(page.getByText("No lessons match this filter.")).toBeVisible();
    await button("Show all lessons").click();
    await expect(page.locator(".plan-row")).toHaveCount(1);
    const destination = page
      .locator(".plan-month button:not([aria-current])")
      .first();
    await page.locator(".plan-row time").dragTo(destination);
    await expect(form.getByRole("heading")).toHaveText("Reschedule lesson");
    await button("Save date").click();
    await expect(form).toBeHidden();
    await layouts(page, "month");
  });
});

test("explore skill connections with map controls, search, filters and mobile list", async ({
  page,
}) => {
  await page.goto("/skills");
  await expect(
    page.getByRole("main").getByRole("link", { name: "Log in" }),
  ).toHaveAttribute("href", "/login?next=skills");
  await student(page, async () => {
    await page.goto("/skills");
    const button = (name: string | RegExp) =>
      page.getByRole("button", { name, exact: true });
    await expect(page.locator(".skill-choice")).toHaveCount(11);
    await button("Zoom in").click();
    await expect(page.getByLabel("Map zoom")).toHaveText("120%");
    await button("Collapse File storage").press("Enter");
    await expect(page.locator(".skill-choice")).toHaveCount(1);
    await button("Reset map and expand all branches").click();
    await expect(page.locator(".skill-choice")).toHaveCount(11);
    await page
      .locator(".skill-choice")
      .filter({ hasText: "TCP connections" })
      .click();
    await expect(page.locator("#skill-heading")).toHaveText("TCP connections");
    await page.getByLabel("Search skills").fill("noSuchTerm");
    await expect(page.getByText(/No matching skills/)).toBeVisible();
    await button("Clear filters").click();
    await page
      .getByLabel("Progress", { exact: true })
      .selectOption("Completed");
    await expect(page.getByText("0 matches")).toBeVisible();
    await button("Clear filters").click();
    await layouts(page, "map");
    await page.reload();
    await expect(page.locator(".skill-list li")).toHaveCount(11);
    await page.getByLabel("Search skills").fill("TCP connections");
    await page.locator(".skill-list button").press("Enter");
    await expect(page.locator(".skill-details")).toBeFocused();
    await page.getByRole("link", { name: "Start lesson" }).click();
    await expect(page).toHaveURL(/learn\/tcp-handshake/);
  });
});

test("notifications follow study targets and badge awards, activity records a pass", async ({
  page,
}) => {
  await student(page, async () => {
    const today = (
      await (await page.request.get("/api/v1/progress")).json()
    ).week.at(-1).date;
    for (const key of ["tcp-handshake", "first-byte"]) {
      expect(
        (
          await page.request.put("/api/v1/study-plan/" + key, {
            headers,
            data: { day: today },
          })
        ).ok(),
      ).toBeTruthy();
    }
    await page.goto("/notifications");
    const button = (name: string | RegExp) =>
      page.getByRole("button", { name, exact: true });
    const bell = page.locator(".notification-bell");
    await expect(bell).toHaveAccessibleName("Notifications, 2 unread");
    await button("Mark all as read").click();
    await expect(bell).toHaveAccessibleName("Notifications");
    await button(/Mark as unread · The TCP/).click();
    await expect(bell).toHaveAccessibleName("Notifications, 1 unread");
    await button(/Archive · The TCP/).click();
    await expect(page.locator(".notification-item")).toHaveCount(1);
    await button("Archive").click();
    await button(/Move to inbox · The TCP/).click();
    await expect(page.getByText("Your archive is empty")).toBeVisible();
    await button("Inbox").click();
    await button(/Delete · Where/).click();
    await button("Delete notification").click();
    await expect(page.locator(".notification-item")).toHaveCount(1);
    await page.getByRole("checkbox", { name: "Study reminders" }).uncheck();
    await expect(page.locator(".notification-item")).toHaveCount(0);
    await page.reload();
    await expect(
      page.getByRole("checkbox", { name: "Study reminders" }),
    ).not.toBeChecked();
    await page.getByRole("checkbox", { name: "Study reminders" }).check();
    await page.locator(".notification-item a").click();
    await page.getByRole("radio", { name: "401", exact: true }).check();
    await page
      .getByRole("radio", { name: "Client → Server · ACK 901" })
      .check();
    await page.getByRole("radio", { name: /synchronized sequence/ }).check();
    await button("Check answers").click();
    await expect(bell).toHaveAccessibleName("Notifications, 2 unread");
    await bell.click();
    await expect(page.locator(".notification-item")).toHaveCount(2);
    await layouts(page, "inbox");
    await page.getByLabel("Category").selectOption("badges");
    await expect(page.locator(".notification-item")).toHaveCount(1);
    await page.getByRole("link", { name: "First steps" }).click();
    await expect(page.locator("#badges")).toBeInViewport();
    await expect(page.getByText("Level 2", { exact: true })).toBeVisible();
    await expect(
      page.locator(".activity-badges [data-earned=true]"),
    ).toHaveCount(1);
    const todayButton = page.locator('.activity-days [aria-current="date"]');
    await todayButton.press("Home");
    await expect(button("Previous day")).toBeDisabled();
    await page.locator(".activity-days button").first().press("End");
    await expect(todayButton).toBeFocused();
    await expect(page.locator(".activity-detail")).toContainText("Passed1");
    await layouts(page, "activity");
  });
});
