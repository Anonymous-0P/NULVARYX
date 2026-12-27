import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { headers } from "./target";

// Exercise the actual guest tools and terminal. Never record per-run receipts.
test.use({ screenshot: "off", trace: "off", video: "off" });

// Independent, ordered selections from the case files, grouped by learner
// so the real session and submission limits stay in effect.
const groups = [
  {
    Beacon: "cat current/build current/owner previous/build",
    Drift: "sort station.log | sed -n '2p;3p;5p'",
    Ember: "ls -l cabinet; cat cabinet/birch cabinet/pine cabinet/cedar",
    Grove:
      "wc -l plots/*; wc -c plots/*; cat plots/central plots/east plots/south",
  },
  {
    Orbit:
      "grep '^B,11' sensors.csv; grep '^B,12:00' sensors.csv; grep '^A,12:00,' sensors.csv",
    Quarry:
      "gzip -dc samples.tar.gz | tar -xf -; cat samples/manifest samples/specimens/27 samples/labels/rust",
    Delta:
      "grep retention after.conf; grep destination before.conf; grep approved changes.log; grep schedule after.conf",
  },
  {
    Echo: "sort queue | uniq -c; grep BZ index.txt; grep CH index.txt; grep EX index.txt; grep FX index.txt",
    Frost:
      "gzip -dc stream.log.2.gz | grep id=72; gzip -dc stream.log.1.gz | grep id=72; grep completed stream.log",
    Harbor:
      "sha256sum -c manifest; grep green index.txt; grep red index.txt; grep blue index.txt; grep yellow index.txt",
  },
  {
    Iris: "grep u4 grants; grep u2 grants; grep u3 grants; grep u5 grants",
    Kepler:
      "grep id=4 intake.log; grep id=4 workers.log; grep v2 usage; grep id=7 intake.log",
    Summit:
      "grep verified snapshots/index; gzip -dc snapshots/peak.tar.gz | tar -xf -; cat peak/live; grep id=18 peak/runs.log; grep '18 signed' peak/approvals",
  },
];

for (const group of groups) {
  test(
    "Linux challenges on " + Object.keys(group).join(", "),
    async ({ page }) => {
      test.setTimeout(300000);
      const password = randomUUID() + "-test";
      const register = await page.request.post("/api/v1/auth/register", {
        headers,
        data: {
          email: randomUUID() + "@example.org",
          name: "Lab student",
          password,
        },
      });
      expect(register.status()).toBe(201);
      try {
        await page.goto("/labs");
        let total = 0;
        for (const [name, line] of Object.entries(group)) {
          await test.step(name, async () => {
            await page.getByRole("checkbox", { name: /assigned VM/ }).check();
            await page.getByRole("button", { name: "Start " + name }).click();
            const command = page.getByRole("textbox", {
              name: "Linux command",
            });
            await expect(command).toBeEnabled({ timeout: 60000 });
            const count = await page.locator(".lab-brief li").count();
            expect([3, 4]).toContain(count);
            await command.fill(line);
            await command.press("Enter");
            const terminal = page.getByRole("log");
            const receipts = terminal.getByRole("button");
            await expect.poll(() => receipts.count()).toBe(count);
            if (name === "Harbor") {
              await expect
                .poll(async () =>
                  (await terminal.innerText()).includes("delivery/red: OK"),
                )
                .toBe(true);
            }
            for (let i = 0; i < count; i++) {
              await receipts.nth(i).click();
              const grade = page.waitForResponse((res) =>
                res.url().endsWith("/flags"),
              );
              await page.getByRole("button", { name: "Submit flag" }).click();
              expect(await (await grade).json()).toEqual({
                objective: i + 1,
                newly_solved: true,
              });
              await expect(
                page.getByText("Captured", { exact: true }),
              ).toHaveCount(i + 1);
            }
            await expect(page.getByText(/Machine complete/)).toBeVisible();
            await page.getByRole("button", { name: "Stop machine" }).click();
            total += count;
            await expect(
              page.getByText(total + " of 50 flags captured"),
            ).toBeVisible();
            await expect(
              page.getByRole("button", { name: "Review " + name }),
            ).toBeVisible();
          });
        }
        const progress = await (
          await page.request.get("/api/v1/progress")
        ).json();
        expect(progress.labs.completed_machines).toBe(
          Object.keys(group).length,
        );
        expect(progress.machine_solves).toHaveLength(total);
      } finally {
        // Close the console before Playwright assembles failure snapshots.
        const request = page.request;
        await page.close();
        await request.delete("/api/v1/users/me", {
          headers,
          data: { password },
        });
      }
    },
  );
}
