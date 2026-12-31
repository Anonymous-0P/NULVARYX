import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";
import { headers } from "./target";

test("DNS trace compares a warm answer against expiry and resumes only for the owner", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/lessons/dns/state")) requests.push(r.method());
  });
  const model = page.getByRole("region", { name: "Trace a DNS lookup" });
  const button = (name: string) =>
    model.getByRole("button", { name, exact: true });
  await page.goto("/learn/dns");
  await button("Start trace").press("Enter");
  await expect(model).toContainText("Ask for the A record");
  await button("Second lookup").click();
  await button("Next step").click();
  await expect(model).toContainText("Cache hit");
  await expect(model).toContainText("30 s left");
  await model.getByLabel("Repeat after").selectOption("60");
  await expect(model).toContainText("Expired");
  for (let i = 0; i < 7; i++) await button("Next step").click();
  await expect(model).toContainText("Cache miss");
  await expect(model).toContainText("60 s left");
  await button("Previous DNS step").click();
  await expect(model).toContainText("Store the answer");
  await button("Restart DNS trace").click();
  await expect(button("Start trace")).toBeVisible();
  await page.reload();
  await expect(model.getByLabel("Repeat after")).toHaveValue("30");
  expect(requests).toEqual([]);
  const password = randomUUID();
  const account = await page.request.post("/api/v1/auth/register", {
    headers,
    data: { name: "Sam", email: randomUUID() + "@example.org", password },
  });
  expect(account.status()).toBe(201);
  try {
    await page.reload();
    await model.getByLabel("Record TTL").selectOption("30");
    await button("Second lookup").click();
    await button("Next step").press("Enter");
    await expect(page.locator(".sync-status")).toHaveText("Saved");
    await page.reload();
    await expect(model).toContainText("Find the top-level domain");
    await expect(model).toContainText("10 / 16");
    await expect(model.getByLabel("Record TTL")).toHaveValue("30");
    for (const width of [1366, 320]) {
      await page.setViewportSize({ width, height: 960 });
      const mode = width === 320 ? "dark" : "light";
      if ((await page.locator("html").getAttribute("data-theme")) !== mode)
        await page
          .getByRole("button", { name: "Switch to " + mode + " mode" })
          .click();
      if (process.env.CAPTURE)
        await model.screenshot({
          path: ".local/workspace-dns-" + width + ".png",
        });
      expect(
        await model.evaluate(
          (n) =>
            n.scrollWidth <= n.clientWidth &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      const result = await new AxeBuilder({ page })
        .include("#dns-model")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        result.violations.map((v) => [v.id, v.nodes[0].failureSummary]),
      ).toEqual([]);
    }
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
