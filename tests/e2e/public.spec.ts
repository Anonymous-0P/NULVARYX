import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("network, command palette, catalog search, careers and theme", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.getByRole("link", { name: "Open lesson" })).toBeVisible();
  await page.getByRole("button", { name: "Close details" }).click();
  await expect(
    page.getByRole("button", { name: "Learn", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Control+k");
  await page
    .getByRole("textbox", { name: "Search pages and lessons" })
    .fill("TCP");
  await expect(
    page.getByRole("button", { name: /TCP three-way/ }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/learn\/tcp-handshake/);
  await page.getByRole("button", { name: "Focus mode" }).click();
  await expect(
    page.getByRole("heading", { name: "Lesson tools" }),
  ).not.toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Browse all courses" }).click();
  await page.getByLabel("Search courses and lessons").fill("Triage");
  await expect(page.locator(".lesson-list a")).toHaveCount(1);
  await page.getByRole("button", { name: "Platform", exact: true }).click();
  await page.getByRole("menuitem", { name: "Career explorer" }).click();
  await page.getByRole("button", { name: "Security assessor" }).click();
  await page.getByRole("link", { name: "Explore this path" }).click();
  await expect(
    page.getByRole("heading", { name: "Ethical Hacking" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.getByRole("button", { name: "Search pages and lessons" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Academy" })
    .click();
  await expect(page).toHaveURL(/academy$/);
});

test("globe shortcuts and machine details work with a keyboard on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const node = page.getByRole("button", { name: "Practice", exact: true });
  await node.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Try the model" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(node).toBeFocused();
  await page.getByRole("link", { name: "Browse Labs" }).click();
  await page.getByLabel("Search machines").fill("archive recovery");
  await expect(
    page.getByText("1 of 15 machines", { exact: true }),
  ).toBeVisible();
  const quarry = page
    .locator(".machine-row summary")
    .filter({ hasText: "Quarry" });
  await quarry.press("Enter");
  await expect(
    page.getByText("Archive manifest", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".machine-challenges li")).toHaveCount(3);
  await quarry.press("Space");
  await expect(
    page.getByText("Archive manifest", { exact: true }),
  ).toBeHidden();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator(".machine-row")).toHaveCount(15);
});

test("TCP model controls recalculate both streams", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Adjust parameters" }).click();
  await page.getByLabel("Client start").selectOption("400");
  await page.getByLabel("Server start").selectOption("900");
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.locator(".inspection")).toContainText("SEQ 900 · ACK 401");
  await page.getByRole("button", { name: /^Server / }).click();
  await expect(page.locator(".inspection")).toContainText("Port 443");
  await page.getByRole("button", { name: "Inspect segment" }).click();
  await page.getByRole("button", { name: "Previous step" }).click();
  await expect(page.getByLabel("Handshake timeline")).toHaveValue("1");
  await page.getByLabel("Handshake timeline").press("End");
  await expect(page.locator(".inspection")).toContainText("SEQ 401 · ACK 901");
  await page.getByRole("button", { name: "Restart" }).click();
  await page.getByLabel("Playback speed").selectOption("2");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByLabel("Handshake timeline")).toHaveValue("3");
  await page.getByText("Predict the server’s acknowledgment").click();
  await page.getByRole("button", { name: "401", exact: true }).click();
  await expect(page.getByText(/Correct. The SYN/)).toBeVisible();
  await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await page.getByRole("button", { name: "Exit fullscreen" }).click();
});

test("public routes and phone lesson drawers", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const failures: string[] = [];
  page.on("pageerror", (e) => failures.push(e.message));
  for (const url of [
    "/",
    "/platform",
    "/paths",
    "/paths/foundations",
    "/academy",
    "/careers",
    "/demo",
    "/labs",
    "/range",
    "/campus",
    "/community",
    "/pricing",
    "/docs",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/acceptable-use",
    "/disclosure",
    "/register",
    "/login",
    "/forgot",
    "/reset",
    "/verify",
    "/learn/tcp-handshake",
  ]) {
    const res = await page.goto(url);
    expect(res?.status(), url).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    if (url === "/") await expect(page.locator(".path-card")).toHaveCount(3);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    if (overflow) failures.push(url + " overflows");
  }
  await page.getByRole("button", { name: "Lesson tools" }).click();
  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await page.getByRole("button", { name: "Close tools" }).click();
  await page.getByRole("button", { name: "Curriculum", exact: true }).click();
  await page.getByRole("link", { name: /Finding a device/ }).click();
  await expect(
    page.getByRole("heading", { name: /Finding a device/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Learning paths" })
    .click();
  await expect(page).toHaveURL(/\/paths$/);
  expect(failures).toEqual([]);
});

test("WCAG automated checks in both themes", async ({ page }) => {
  const issues: string[] = [];
  for (const url of [
    "/",
    "/register",
    "/demo",
    "/learn/tcp-handshake",
    "/academy",
    "/labs",
    "/paths",
  ]) {
    await page.goto(url);
    await expect(page.locator("h1").first()).toBeVisible();
    if (url === "/") await expect(page.locator(".path-card")).toHaveCount(3);
    for (const theme of ["dark", "light"]) {
      if ((await page.locator("html").getAttribute("data-theme")) !== theme)
        await page
          .getByRole("button", { name: "Switch to " + theme + " mode" })
          .click();
      await page.waitForTimeout(300);
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const v of violations)
        issues.push(
          [
            url,
            theme,
            v.id,
            v.nodes[0].target.join(" "),
            v.nodes[0].failureSummary,
          ].join(" "),
        );
    }
  }
  expect(issues).toEqual([]);
});
