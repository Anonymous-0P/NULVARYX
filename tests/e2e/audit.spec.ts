import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { headers } from "./target";

test("verified administrator filters and exports exact audit events on mobile", async ({
  page,
}) => {
  const email = "audit-" + randomUUID() + "@example.org";
  const password = randomUUID();
  const mailbox = resolve(process.env.MAILBOX_DIR ?? ".local/mail");
  const python =
    process.platform === "win32" ? ".venv/Scripts/python.exe" : "python";
  function role(action: "promote" | "demote") {
    execFileSync(python, ["-m", "nx.cli", action, email], {
      env: { ...process.env, PYTHONPATH: "apps/api" },
    });
  }
  const account = await page.request.post("/api/v1/auth/register", {
    headers,
    data: { name: "Audit test", email, password },
  });
  expect(account.status()).toBe(201);
  const { id } = await account.json();
  const search = "/api/v1/admin/audit/search";
  expect(
    (await page.request.post(search, { headers, data: {} })).status(),
  ).toBe(403);

  function verificationToken() {
    const body = readdirSync(mailbox)
      .filter((name) => name.includes("-verify-"))
      .map((name) =>
        readFileSync(resolve(mailbox, name), "utf8").replaceAll("\r", ""),
      )
      .find((message) => message.startsWith("To: " + email + "\n"));
    return body?.split("#token=")[1].split(/\s/)[0];
  }
  await expect.poll(() => !!verificationToken()).toBeTruthy();
  expect(
    (
      await page.request.post("/api/v1/auth/verify", {
        headers,
        data: { token: verificationToken() },
      })
    ).ok(),
  ).toBeTruthy();
  role("promote");
  try {
    expect(
      (
        await page.request.post("/api/v1/auth/login", {
          headers,
          data: { email, password },
        })
      ).ok(),
    ).toBeTruthy();
    const result = await page.request.post(search, {
      headers,
      data: { actor_id: id, action: "login.succeeded" },
    });
    const { items } = await result.json();
    expect(items).toHaveLength(1);
    const day = items[0].created_at.slice(0, 10);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/admin");
    await page.getByRole("button", { name: "Audit log" }).click();
    const form = page.getByRole("form", { name: "Filter audit log" });
    const apply = form.getByRole("button", { name: "Apply filters" });
    const download = page.getByRole("button", { name: "Export page" });
    await form.getByLabel("Action").selectOption("login.succeeded");
    await form.getByLabel("Actor ID").fill(id);
    await form.getByLabel("From (UTC)").fill(day);
    await form.getByLabel("Through (UTC)").fill(day);
    await expect(download).toBeDisabled();
    await apply.click();
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Copy actor ID " + id }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Next", exact: true }),
    ).toBeDisabled();
    const file = page.waitForEvent("download");
    await download.click();
    const path = await (await file).path();
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual(items);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    await form.getByLabel("Subject").fill(id);
    await apply.click();
    await expect(
      page.getByRole("heading", { name: "No matching events" }),
    ).toBeVisible();
    await expect(download).toBeDisabled();
    await form.getByRole("button", { name: "Reset" }).click();
    await expect(form.getByLabel("Actor ID")).toHaveValue("");
    await expect(form.getByLabel("Action")).toHaveValue("");
    await expect(
      page.getByRole("table", { name: "Audit events" }),
    ).toContainText("operator.promote");
  } finally {
    role("demote");
    await page.request.post("/api/v1/auth/login", {
      headers,
      data: { email, password },
    });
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
