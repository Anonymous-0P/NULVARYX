import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect, type Locator } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { headers } from "./target";

// Keep the grading fixture in the test runner. Only normal user actions reach the page.
test.use({ screenshot: "off", trace: "off", video: "off" });
type Fixture = {
  kind: string;
  items: string[];
  slots: string[];
  solution: number[];
};

const games: Record<string, { games: Fixture[] }> = JSON.parse(
  readFileSync("content/courses/games.json", "utf8"),
);

async function solve(board: Locator, game: Fixture) {
  if (game.kind === "dial") {
    const dial = board.getByRole("slider");
    await dial.press("End");
    await dial.press("Home");
    const min = Number(await dial.getAttribute("min"));
    for (let n = min; n < game.solution[0]; n++) await dial.press("ArrowRight");
  } else {
    const labels = game.kind === "sort" ? game.slots : game.items;
    for (const i of game.solution)
      await board.getByRole("button", { name: labels[i], exact: true }).click();
  }
  await board.getByRole("button", { name: "Check game" }).click();
  await expect(board.getByRole("button", { name: "Play again" })).toBeVisible();
}

test("guest games cover every concept on mobile with hints, retries and keyboard controls", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 360, height: 800 });
  const failures: string[] = [];
  page.on("pageerror", (e) => failures.push(e.name));
  let count = 0;
  for (const [key, lesson] of Object.entries(games)) {
    await page.goto("/learn/" + key);
    const boards = page.locator(".concept-game");
    await expect(boards).toHaveCount(lesson.games.length);
    if (key === "first-byte") {
      await page.getByRole("button", { name: "Play along" }).press("Enter");
      await expect(page.locator("#concept-0")).toBeFocused();
      const board = boards.first();
      const tiles = board.locator(".game-tile");
      await tiles.last().press("Space");
      await board.getByRole("button", { name: "Undo" }).click();
      for (const tile of await tiles.all()) await tile.press("Enter");
      await board.getByRole("button", { name: "Check game" }).click();
      await expect(board.getByText("Try again.")).toBeVisible();
      for (let i = 0; i < 3; i++)
        await board.getByRole("button", { name: "Undo" }).click();
    }
    for (const [index, game] of lesson.games.entries()) {
      const board = boards.nth(index);
      await solve(board, game);
      await expect(board.getByText("Practice star earned.")).toBeVisible();
      await expect(page.locator(".game-tally")).toContainText(
        index + 1 + " of " + lesson.games.length + " stars",
      );
      if (index + 1 < lesson.games.length) {
        await board.getByRole("button", { name: "Next concept" }).click();
        await expect(page.locator("#concept-" + (index + 1))).toBeFocused();
      }
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        )
      )
        failures.push(key + " overflow");
      count++;
    }
  }
  expect(count).toEqual(23);
  expect(failures).toEqual([]);
  await page.reload();
  await expect(page.locator(".game-tally")).toContainText("0 of 2 stars");
});

test("sign in from a concept, collect a star, replay and resume at the next concept", async ({
  page,
}) => {
  await page.goto("/learn/first-byte");
  await page.getByRole("link", { name: "Sign in to save stars" }).click();
  await page.getByRole("link", { name: "Create account" }).click();
  const password = randomUUID() + "-game";
  await page.getByLabel("Name", { exact: true }).fill("Practice learner");
  await page
    .getByLabel("Email", { exact: true })
    .fill(randomUUID() + "@example.org");
  await page.getByPlaceholder("At least 12 characters").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/learn\/first-byte#games$/);
  const board = page.locator(".concept-game").first();
  const fixture = games["first-byte"].games[0];
  await solve(board, fixture);
  await expect(board.getByText("Star earned!")).toBeVisible();
  await board.getByRole("button", { name: "Play again" }).click();
  await solve(board, fixture);
  await expect(board.getByText("Solved again.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("1 of 23 stars earned")).toBeVisible();
  await page.getByRole("link", { name: "Continue games" }).click();
  await expect(page.locator("#concept-1")).toBeFocused();
  await expect(page.locator(".game-tally")).toContainText("1 of 2 stars");
  await expect(board.getByRole("button", { name: "Play again" })).toBeVisible();
  const collect = page.locator(".concept-game").last();
  await collect.locator(".game-tile").first().click();
  const results = await new AxeBuilder({ page })
    .include(".lesson")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  await collect.getByRole("button", { name: "Reset" }).click();
  await solve(collect, games["first-byte"].games[1]);
  await expect(page.getByText("All games solved")).toBeVisible();
  await collect.getByRole("button", { name: "Guided exercise" }).click();
  await expect(page.locator(".practice")).toBeFocused();
  expect(
    (
      await page.request.delete("/api/v1/users/me", {
        headers,
        data: { password },
      })
    ).ok(),
  ).toBeTruthy();
});
