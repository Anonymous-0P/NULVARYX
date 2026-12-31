import { test, expect, type APIRequestContext } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";

import { headers, origin } from "./target";
const emailFor = (role: string) =>
  "local-" + role + "-" + randomUUID() + "@example.org";
const pw = () => randomUUID() + "-test";
const mailbox = resolve(process.env.MAILBOX_DIR ?? ".local/mail");

function operator(action: "promote" | "demote", email: string) {
  const python =
    process.platform === "win32" ? ".venv/Scripts/python.exe" : "python";
  execFileSync(python, ["-m", "nx.cli", action, email], {
    env: { ...process.env, PYTHONPATH: "apps/api" },
  });
}
function newMail() {
  const existing = new Set(existsSync(mailbox) ? readdirSync(mailbox) : []);
  return (email: string, purpose: string) => {
    const match = readdirSync(mailbox)
      .filter(
        (name) => !existing.has(name) && name.includes("-" + purpose + "-"),
      )
      .map((name) =>
        readFileSync(resolve(mailbox, name), "utf8").replaceAll("\r", ""),
      )
      .find((body) => body.startsWith("To: " + email + "\n"));
    const link = match
      ?.split("\n")
      .find((line) => line.startsWith(origin + "/" + purpose + "#token="));
    if (!link) throw new Error("No local test message yet");
    return link;
  };
}
async function register(
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const res = await request.post("/api/v1/auth/register", {
    headers,
    data: { email, name: "Test student", password },
  });
  expect(res.status()).toBe(201);
}
async function cleanup(
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const login = await request.post("/api/v1/auth/login", {
    headers,
    data: { email, password },
  });
  if (login.ok()) {
    const result = await request.delete("/api/v1/users/me", {
      headers,
      data: { password },
    });
    expect(result.status()).toBe(200);
  }
}
test("verification, second device, reset, export and account removal", async ({
  page,
  request,
}) => {
  const email = emailFor("account");
  const password = pw();
  const replacement = pw();
  const mail = newMail();
  await register(page.request, email, password);
  await expect
    .poll(() => {
      try {
        return !!mail(email, "verify");
      } catch {
        return false;
      }
    })
    .toBe(true);
  await page.goto(mail(email, "verify"));
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByText("Email verified.")).toBeVisible();
  const second = await request.post("/api/v1/auth/login", {
    headers,
    data: { email, password },
  });
  expect(second.ok()).toBeTruthy();
  await page.goto("/settings");
  await expect(page.getByText("Verified", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("Other session")).toHaveCount(0);
  expect((await request.get("/api/v1/progress")).status()).toBe(401);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export learning data" }).click();
  expect((await download).suggestedFilename()).toBe("nulvaryx-learning.json");
  await page.goto("/forgot");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/a reset link is on its way/)).toBeVisible();
  await page.goto(mail(email, "reset"));
  await page.getByPlaceholder("At least 12 characters").fill(replacement);
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByText(/Password reset. Sign in/)).toBeVisible();
  expect((await page.request.get("/api/v1/progress")).status()).toBe(401);
  expect(
    (
      await page.request.post("/api/v1/auth/login", {
        headers,
        data: { email, password: replacement },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByPlaceholder("Your password").fill(replacement);
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page).toHaveURL(origin + "/");
  expect((await page.request.get("/api/v1/progress")).status()).toBe(401);
});

test("local operator permission, suspension, audit and private contact inbox", async ({
  page,
  request,
}) => {
  const email = emailFor("operator");
  const student = emailFor("student");
  const password = pw();
  const mail = newMail();
  await register(page.request, email, password);
  await register(request, student, password);
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(403);
  const token = mail(email, "verify").split("#token=")[1];
  expect(
    (
      await page.request.post("/api/v1/auth/verify", {
        headers,
        data: { token },
      })
    ).ok(),
  ).toBeTruthy();
  operator("promote", email);
  try {
    expect((await page.request.get("/api/v1/admin/users")).status()).toBe(401);
    expect(
      (
        await page.request.post("/api/v1/auth/login", {
          headers,
          data: { email, password },
        })
      ).ok(),
    ).toBeTruthy();
    await page.goto("/contact");
    await page.getByLabel("Reply address").fill(student);
    await page
      .getByLabel("Message", { exact: true })
      .fill("Private QA inquiry for " + student);
    await page.getByRole("button", { name: "Submit message" }).click();
    await expect(page.getByRole("status")).toContainText("administrator inbox");
    await page.goto("/admin");
    await page.getByLabel("Search accounts").fill(student);
    await expect(page.locator("tbody tr")).toHaveCount(1);
    page.on("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Suspend" }).click();
    await expect(page.getByText("Suspended")).toBeVisible();
    expect((await request.get("/api/v1/progress")).status()).toBe(401);
    await page.getByRole("button", { name: "Restore" }).click();
    await expect(page.getByText("Active", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Audit log" }).click();
    await expect(
      page.getByRole("table", { name: "Audit events" }),
    ).toContainText("access.disabled");
    await page.getByRole("button", { name: "Inbox", exact: true }).click();
    const ticket = page
      .locator("section")
      .filter({ hasText: "Private QA inquiry for " + student });
    await expect(ticket).toBeVisible();
    await ticket.getByRole("button", { name: "Remove" }).click();
    await expect(ticket).toHaveCount(0);
  } finally {
    operator("demote", email);
    await cleanup(page.request, email, password);
    await cleanup(request, student, password);
  }
});

test("onboarding, dashboard and settings are accessible on mobile", async ({
  page,
}) => {
  const email = emailFor("mobile");
  const password = pw();
  await page.setViewportSize({ width: 360, height: 800 });
  await register(page.request, email, password);
  const issues: string[] = [];
  const paths = [
    "/onboarding",
    "/dashboard",
    "/settings",
    "/learn/tcp-handshake",
  ];
  try {
    for (const path of paths) {
      if (path === "/dashboard") {
        await page.getByRole("button", { name: "Continue" }).click();
        await page.getByRole("button", { name: "See my roadmap" }).click();
        await page.getByRole("button", { name: "Open dashboard" }).click();
        await expect(page).toHaveURL(/dashboard$/);
      } else await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForTimeout(330);
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        )
      )
        issues.push(path + " overflow");
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const v of violations)
        issues.push(
          path +
            " " +
            v.id +
            " " +
            v.nodes[0].target +
            " " +
            v.nodes[0].failureSummary,
        );
    }
    expect(issues).toEqual([]);
  } finally {
    await cleanup(page.request, email, password);
  }
});
