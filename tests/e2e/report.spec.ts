import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { headers } from "./target";

test("private report tracks reviews, retries, retained credit and print layout", async ({
  page,
}) => {
  await page.goto("/report");
  await expect(
    page.getByRole("heading", { name: "Sign in to continue" }),
  ).toBeVisible();
  const password = randomUUID();
  const signup = await page.request.post("/api/v1/auth/register", {
    headers,
    data: {
      name: "Report learner",
      email: randomUUID() + "@example.org",
      password,
    },
  });
  expect(signup.ok()).toBeTruthy();
  try {
    await page.goto("/report");
    await expect(page.getByText(/Your scores will appear/)).toBeVisible();
    const review = page.getByRole("region", { name: "Review queue" });
    const history = page.getByRole("region", { name: "Check history" });
    const lesson = "The TCP three-way handshake";
    const submit = page.getByRole("button", { name: "Check answers" });
    const miss = async () => {
      await expect(submit).toBeVisible();
      for (const group of await page
        .getByRole("group")
        .filter({ has: page.getByRole("radio") })
        .all()) {
        await group.getByRole("radio").first().check();
      }
      await submit.click();
      await expect(page.getByText(/Review the hints/)).toBeVisible();
    };

    await page.goto("/learn/tcp-handshake");
    await miss();
    await page.goto("/report");
    await expect(history).toContainText("1 attempt");
    await review.getByRole("link", { name: new RegExp(lesson) }).press("Enter");
    await page.getByRole("radio", { name: "401", exact: true }).check();
    await page
      .getByRole("radio", { name: "Client → Server · ACK 901" })
      .check();
    await page.getByRole("radio", { name: /synchronized sequence/ }).check();
    await submit.click();
    await expect(page.getByText(/Lesson complete · 3\/3/)).toBeVisible();
    await page.goBack();
    await expect(review).toContainText("You passed");
    await expect(history).toContainText("2 attempts");

    await page.goto("/learn/tcp-handshake");
    await miss();
    await page.goto("/report");
    await expect(review).toContainText("Previously passed");
    await expect(history).toContainText("3 attempts");
    await expect(page.locator(".report-summary")).toContainText("XP earned100");
    await expect(page.locator(".report-practice")).toContainText(
      "Concept stars",
    );
    await expect(page.locator(".report-practice")).toContainText("Lab flags");
    if (process.env.CAPTURE)
      await page.screenshot({ path: ".local/report.png", fullPage: true });

    for (const width of [1366, 320]) {
      await page.setViewportSize({ width, height: 900 });
      if (width === 320) {
        await page.getByRole("button", { name: "Switch to dark mode" }).click();
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
      ).toBe(true);
      const result = await new AxeBuilder({ page })
        .include(".learning-report")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(result.violations.map((v) => [v.id, v.nodes[0].target])).toEqual(
        [],
      );
    }
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".workspace-nav")).toBeHidden();
    await expect(page.locator(".topbar")).toBeHidden();
    await expect(page.locator(".report-imprint")).toBeVisible();
    await expect(history).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Print or save PDF" }),
    ).toBeHidden();
    expect((await page.pdf({ format: "A4" })).length).toBeGreaterThan(1000);
  } finally {
    const response = await page.request.delete("/api/v1/users/me", {
      headers,
      data: { password },
    });
    expect(response.ok()).toBeTruthy();
  }
});
