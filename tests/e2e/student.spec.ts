import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("register, choose a path, learn, persist progress and sign in again", async ({
  page,
}) => {
  const email = "journey-" + randomUUID() + "@example.org";
  const password = "Lesson check " + randomUUID();
  page.on("pageerror", (e) => console.error(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/api/") && r.status() >= 400)
      console.error(r.url(), r.status());
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Start learning" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Jamie");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByPlaceholder("At least 12 characters").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Where are you starting?" }),
  ).toBeVisible();
  await page.getByLabel("Take a three-question").check();
  const dropdowns = page.getByRole("combobox");
  await dropdowns.nth(4).selectOption({ index: 2 });
  await dropdowns.nth(5).selectOption({ index: 1 });
  await dropdowns.nth(6).selectOption({ index: 3 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Main interest").selectOption("Defend systems");
  await page.getByRole("button", { name: "See my roadmap" }).click();
  await expect(page.getByText(/Placement check · 3\/3/)).toBeVisible();
  await expect(page.locator('input[value="defense"]')).toBeChecked();
  await page.getByRole("button", { name: "Open dashboard" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Jamie." }),
  ).toBeVisible();
  if (process.env.CAPTURE)
    await page.screenshot({ path: ".local/dashboard.png" });
  await page.getByRole("link", { name: "Start lesson" }).click();
  await expect(
    page.getByRole("heading", { name: "The TCP three-way handshake" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Bookmark lesson" }).click();
  await expect(
    page.getByRole("button", { name: "Remove bookmark" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Adjust parameters" }).click();
  await page.getByLabel("Client start").selectOption("400");
  await page.getByLabel("Server start").selectOption("900");
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await page
    .getByLabel("Personal notes")
    .fill("Check the next ACK. <b>Private</b>");
  await expect(page.locator(".sync-status")).toHaveText("Saved");
  await page.reload();
  await expect(page.getByLabel("Personal notes")).toHaveValue(
    "Check the next ACK. <b>Private</b>",
  );
  await expect(page.getByLabel("Handshake timeline")).toHaveValue("2");
  await expect(page.locator(".inspection")).toContainText("SEQ 900 · ACK 401");
  for (const g of await page
    .getByRole("group")
    .filter({ has: page.getByRole("radio") })
    .all())
    await g.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Check answers" }).click();
  await expect(page.getByText(/Review the hints/)).toBeVisible();
  await page.getByRole("radio", { name: "401", exact: true }).check();
  await page.getByRole("radio", { name: "Client → Server · ACK 901" }).check();
  await page.getByRole("radio", { name: /synchronized sequence/ }).check();
  await page.getByRole("button", { name: "Check answers" }).click();
  await expect(page.getByText(/Lesson complete · 3\/3/)).toBeVisible();
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.getByRole("link", { name: "Log in", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByPlaceholder("Your password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("100 XP", { exact: true })).toBeVisible();
  await expect(page.getByText("1 of 4 modules complete")).toBeVisible();
  await page.getByRole("button", { name: "Bookmarks" }).click();
  await expect(
    page.locator(".lesson-list").getByText("The TCP three-way handshake"),
  ).toBeVisible();
  if (process.env.CAPTURE)
    await page.screenshot({ path: ".local/complete.png" });
  await page.getByRole("button", { name: "My path" }).click();
  await page.getByRole("link", { name: "Change path" }).click();
  await page
    .getByRole("link", { name: /Beginner Cybersecurity Foundations/ })
    .click();
  await page.getByRole("button", { name: "Switch to this path" }).click();
  await expect(page.getByText("1 of 5 modules complete")).toBeVisible();
  await expect(page.getByText("100 XP", { exact: true })).toBeVisible();
  const deleted = await page.request.delete("/api/v1/users/me", {
    headers: { Origin: "http://localhost:3000", "X-Nulvaryx": "1" },
    data: { password },
  });
  expect(deleted.ok()).toBeTruthy();
});
