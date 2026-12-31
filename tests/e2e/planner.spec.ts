import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { headers } from "./target";

test("schedule and move lessons, export dates, earn completion and remove a plan", async ({
  page,
}) => {
  await page.goto("/planner");
  await expect(
    page.getByRole("heading", { name: "Sign in to continue" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Log in" }),
  ).toHaveAttribute("href", "/login?next=planner");
  const password = randomUUID();
  const register = await page.request.post("/api/v1/auth/register", {
    headers,
    data: {
      email: randomUUID() + "@example.org",
      password,
      name: "Planner student",
    },
  });
  expect(register.status()).toBe(201);
  try {
    await page.goto("/onboarding");
    const button = (name: string | RegExp) =>
      page.getByRole("button", { name, exact: true });
    await button("Continue").click();
    await button("See my roadmap").click();
    await button("Open dashboard").click();
    const nav = page.getByRole("navigation", { name: "Learning workspace" });
    await nav.getByRole("link", { name: "Study planner" }).click();
    await expect(page.getByText("No lessons scheduled")).toBeVisible();
    await button("Add lesson").press("Enter");
    const date = page.getByLabel("Target date");
    const today = await date.inputValue();
    await page
      .getByRole("combobox", { name: "Lesson" })
      .selectOption("tcp-handshake");
    await date.fill("2000-01-01");
    await page.route(
      "**/api/v1/study-plan/tcp-handshake",
      (route) =>
        route.fulfill({ status: 503, json: { detail: "Retry scheduling." } }),
      { times: 1 },
    );
    await button("Save date").click();
    await expect(page.getByRole("alert")).toContainText("Retry scheduling.");
    await expect(date).toHaveValue("2000-01-01");
    await button("Save date").click();
    await expect(page.getByText("Overdue", { exact: true })).toBeVisible();
    await page.reload();
    const lesson = "The TCP three-way handshake";
    await button("Reschedule " + lesson).click();
    await expect(date).toHaveValue("2000-01-01");
    await date.fill(today);
    await button("Save date").click();
    await expect(page.getByText("Due today", { exact: true })).toBeVisible();
    await button("Next week").click();
    await expect(page.locator(".plan-total")).toContainText("0 scheduled");
    await button("Previous week").click();
    await page.locator('.plan-dates [aria-current="date"]').click();
    await expect(page.locator(".plan-row")).toHaveCount(1);
    await button("Show all dates").click();
    const download = page.waitForEvent("download");
    await button("Download .ics (1)").click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("nulvaryx-study-plan.ics");
    const contents = readFileSync(await file.path(), "utf8");
    expect(contents).toContain(
      "DTSTART;VALUE=DATE:" + today.replaceAll("-", "") + "\r\n",
    );
    expect(contents).toContain("SUMMARY:" + lesson + "\r\n");
    expect(contents).not.toContain("@example.org");
    await nav.getByRole("link", { name: "Overview" }).click();
    await expect(page.locator(".goal")).toContainText(lesson);
    await nav.getByRole("link", { name: "Study planner" }).click();
    await page.locator(".plan-suggest").first().click();
    await button("Save date").click();
    await expect(page.locator(".plan-row")).toHaveCount(2);
    await page.reload();
    await expect(page.locator(".plan-row")).toHaveCount(2);
    for (const width of [1366, 320]) {
      await page.setViewportSize({ width, height: 900 });
      if (width === 320) await button("Switch to dark mode").click();
      if (process.env.CAPTURE)
        await page.screenshot({
          path: ".local/study-" + width + ".png",
          fullPage: true,
        });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(result.violations.map((v) => [v.id, v.nodes[0].target])).toEqual(
        [],
      );
    }
    await button("Remove " + lesson + " from plan").click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.locator(".plan-row").getByRole("link", { name: lesson }).click();
    await page.getByRole("radio", { name: "401", exact: true }).check();
    await page
      .getByRole("radio", { name: "Client → Server · ACK 901" })
      .check();
    await page.getByRole("radio", { name: /synchronized sequence/ }).check();
    await button("Check answers").click();
    await expect(page.getByText(/Lesson complete/)).toBeVisible();
    await page.goBack();
    await page.getByText("Completed (1)", { exact: true }).click();
    await button("Remove " + lesson + " from plan").click();
    await button("Remove lesson").click();
    await expect(page.locator(".plan-row")).toHaveCount(1);
    await expect(page.locator("summary")).toHaveCount(0);
    await page.goto("/settings");
    const learning = page.waitForEvent("download");
    await button("Export learning data").click();
    const payload = JSON.parse(
      readFileSync(await (await learning).path(), "utf8"),
    );
    expect(payload.study_plan.items).toHaveLength(1);
    expect(payload.learning.xp).toBe(100);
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
});
