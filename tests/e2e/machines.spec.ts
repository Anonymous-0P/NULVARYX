import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { headers } from "./target";

// The terminal intentionally contains private exercise data.
test.use({ screenshot: "off", trace: "off", video: "off" });

test("two Linux guests, isolated console, four server-graded flags", async ({
  page,
}) => {
  test.setTimeout(180000);
  const password = randomUUID() + "-test";
  const requests: string[] = [];
  const marker = "local" + randomUUID().replaceAll("-", "");
  page.on("request", (request) => {
    if (request.url().includes(marker) || request.postData()?.includes(marker))
      requests.push(request.method());
  });
  await page.goto("/labs");
  await page.getByRole("link", { name: "Log in to Labs" }).click();
  await page.getByRole("link", { name: "Create account" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Machine student");
  await page
    .getByLabel("Email", { exact: true })
    .fill(randomUUID() + "@example.org");
  await page.getByPlaceholder("At least 12 characters").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/labs$/);
  const start = (name: string) =>
    page.getByRole("button", { name: "Start " + name });
  const accept = page.getByRole("checkbox", { name: /assigned VM/ });
  const command = page.getByRole("textbox", { name: "Linux command" });
  const terminal = page.getByRole("log");
  const send = async (line: string) => {
    await command.fill(line);
    await command.press("Enter");
  };
  const extract = async (line: string, nth: number) => {
    await send(line);
    const values = async () =>
      (await terminal.innerText()).match(/NX\{[a-f0-9]{20}\}/g) ?? [];
    await expect.poll(async () => (await values()).length).toBe(nth + 1);
    return (await values())[nth];
  };
  const submit = async (flag: string) => {
    await page.getByLabel("Flag", { exact: true }).fill(flag);
    await page.getByRole("button", { name: "Submit flag" }).click();
  };
  const stop = () => page.getByRole("button", { name: "Stop machine" }).click();
  const layout = async () => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  };
  try {
    await expect(start("Atlas")).toBeDisabled();
    await page.getByLabel("Difficulty").selectOption("Advanced");
    await expect(page.getByText("4 of 15 machines")).toBeVisible();
    await page.getByLabel("Search machines").fill("permissions");
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByText("15 of 15 machines")).toBeVisible();
    await accept.check();
    await layout();
    if (process.env.CAPTURE)
      await page.screenshot({ path: ".local/labs-catalog.png" });
    const worker = page.waitForResponse((res) =>
      res.url().includes("/machine-runtime/worker.js"),
    );
    await start("Atlas").click();
    expect((await worker).headers()["content-security-policy"]).toContain(
      "connect-src 'none'",
    );
    await expect(command).toBeEnabled({ timeout: 60000 });
    await expect(terminal).toContainText("Linux 6.8.12");
    await send("ls -a");
    await expect(terminal).toContainText(".handoff");
    await layout();
    if (process.env.CAPTURE)
      await page.screenshot({ path: ".local/labs-atlas.png" });
    await send("cat /proc/net/dev");
    await expect(terminal).toContainText("lo:");
    await expect(terminal).not.toContainText("eth0:");
    await send("echo " + marker + " > /tmp/test");
    await send("cat /tmp/test");
    await expect(terminal).toContainText("\n" + marker);
    await submit("wrong");
    await expect(page.getByText(/That flag doesn’t match/)).toBeVisible();
    const first = await extract("cat .handoff", 0);
    await terminal.getByRole("button").first().click();
    await expect(page.getByLabel("Flag", { exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Submit flag" }).click();
    await expect(page.getByText("Shift receipt accepted.")).toBeVisible();
    await submit(first);
    await expect(
      page.getByText("Shift receipt already captured."),
    ).toBeVisible();
    await page.reload();
    await expect(command).toBeEnabled({ timeout: 60000 });
    await expect(page.getByText("Captured", { exact: true })).toBeVisible();
    await send("cat /tmp/test");
    await expect
      .poll(async () => (await terminal.innerText()).includes("No such file"))
      .toBe(true);
    await stop();
    await page.getByLabel("Machine progress").selectOption("In progress");
    await expect(
      page.getByText("1 of 15 machines", { exact: true }),
    ).toBeVisible();
    await accept.check();
    await page.getByRole("button", { name: "Continue Atlas" }).click();
    await expect(command).toBeEnabled({ timeout: 60000 });
    await expect(page.getByText("Captured", { exact: true })).toHaveCount(1);
    await submit(first);
    await expect(page.getByText(/That flag doesn’t match/)).toBeVisible();
    await submit(await extract("cat surveys/MICA/report.txt", 0));
    await expect(page.getByText(/Machine complete/)).toBeVisible();
    await stop();
    await expect(page.getByText("2 of 50 flags captured")).toBeVisible();
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await accept.check();
    await layout();
    await start("Relay").click();
    await expect(command).toBeEnabled({ timeout: 60000 });
    await layout();
    if (process.env.CAPTURE)
      await page.screenshot({ path: ".local/labs-relay.png", fullPage: true });
    await submit(await extract("grep delivered dispatch.log", 0));
    await expect(page.getByText("Delivery receipt accepted.")).toBeVisible();
    await submit(await extract("grep job=84 audit.log", 1));
    await expect(page.getByText(/Machine complete/)).toBeVisible();
    await stop();
    await page.reload();
    await expect(page.getByText("4 of 50 flags captured")).toBeVisible();
    const progress = await (await page.request.get("/api/v1/progress")).json();
    expect(progress.machine_solves).toHaveLength(4);
    expect(progress.labs.completed_machines).toBe(2);
    await page.getByLabel("Machine progress").selectOption("Complete");
    await expect(
      page.getByText("2 of 15 machines", { exact: true }),
    ).toBeVisible();
    await page.getByText("Capture history").click();
    await expect(page.locator(".lab-summary li")).toHaveCount(4);
    await page.goto("/dashboard");
    await expect(page.getByText("4 of 50 flags captured")).toBeVisible();
    await expect(page.getByText("2 of 15 machines completed")).toBeVisible();
    await page.getByRole("link", { name: "Open Labs" }).click();
    await page.route("**/machine-runtime/seabios.bin", (route) =>
      route.fulfill({ status: 200, body: "damaged" }),
    );
    await accept.check();
    await page.getByRole("button", { name: "Review Atlas" }).click();
    await expect(
      page.getByText("Machine file verification failed."),
    ).toBeVisible();
    await expect(command).toBeDisabled();
    await stop();
    await expect(accept).toBeVisible();
    expect(requests).toEqual([]);
  } finally {
    const request = page.request;
    await page.close();
    await request.delete("/api/v1/users/me", {
      headers,
      data: { password },
    });
  }
});
