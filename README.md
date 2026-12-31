# NULVARYX

**From Zero. Beyond Limits.**

A local Academy with a Next.js App Router interface, FastAPI, native PostgreSQL and 15 browser-based Linux machines. See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the release boundary and test record.

## Open the app

Use [http://localhost:3000](http://localhost:3000) for the UI. Use this exact hostname for browser writes. You can [try the TCP model](http://localhost:3000/demo) without an account.

Play the [first concept game](http://localhost:3000/learn/first-byte#games) or [set the DNS cache timer](http://localhost:3000/learn/dns). Each of the 23 lesson sections includes a short game, hints on mistakes and an explanation on success. Guest stars last for the current visit to a lesson. Sign in before solving to keep stars and resume from the dashboard. Each game earns one star. Knowledge checks award lesson XP separately.

1. Choose **Get started**. Enter an email, a name and a unique password of 12–128 characters.
2. Describe your experience, optionally try the placement check and choose a path. The SOC Analyst path starts with the TCP model. You can also [open the full TCP lesson](http://localhost:3000/learn/tcp-handshake) directly.
3. Change both starting numbers under **Adjust parameters**. Inspect a segment, bookmark the lesson, write a note and wait for **Saved**. Pass the check to earn 100 XP once. Return to the dashboard and switch paths to see shared credit.
4. With local authentication, verification and recovery messages are private text files in `.local/mail`. With Firebase, use the email from the provider. Administrator privileges require a verified account.
5. Open the account menu to review devices, export a learning summary or delete the account. Use **Ctrl/Cmd + K** or the search button to find lessons. Light mode is the initial theme. The header switch remembers your preference.

On the homepage, select a globe marker or its label for a learning shortcut. Press **Escape** to dismiss the details. The globe illustrates study topics. It displays no network activity.

In the [DNS lesson](http://localhost:3000/learn/dns), start the trace and follow the referrals. Compare the second lookup after 30 seconds with a repeat after 60 seconds using the default 60-second record lifetime. The model uses a fixed example and sends no DNS traffic. Signed-in learners can resume their last step.

## Plan and review

On your [dashboard](http://localhost:3000/dashboard), choose **Customize** to show, hide and reorder widgets, pick an opening tab and save the planner’s week or month view. Use the arrows to move widgets with the keyboard. The sidebar opens all workspace destinations on small screens.

Explore the [skill tree](http://localhost:3000/skills) as a map or list. Suggested connections leave every published lesson available. [Activity](http://localhost:3000/activity) shows daily checks, weekly challenges and badges earned from your learning records. Check streaks still use quiz attempts only.

Open [notifications](http://localhost:3000/notifications) to manage announcements for lesson completions, badges and study dates. Reminders appear within seven days of a target and change when it comes due or becomes overdue. Use the category switches to choose which appear. Updates stay in the app.

Open the [study planner](http://localhost:3000/planner) from the dashboard or account menu. Select a day and choose **Add lesson**. Set one date per unfinished lesson. Drag a date onto the calendar or use its pencil button, then confirm the new date. Filter the agenda or compare the week's estimated minutes with your goal. Download upcoming unfinished lessons as an all-day calendar file. Importing the file creates a separate copy. Edits in the Academy do not sync to it.

The [learning report](http://localhost:3000/report) shows the last seven UTC days, recent check scores, practice totals and a review queue. Follow a review link to retry a missed check. Passing clears the recommendation, and a later miss leaves earned XP intact. Use **Print or save PDF** to keep a private copy.

## Windows startup

Use Windows x64, Windows PowerShell 5.1 or PowerShell 7, Node.js 24 with npm, Python 3.14 and free loopback ports 3000, 8000 and 55432. Run commands from the repository root. The initial setup downloads packages. No AI model, Docker daemon, hypervisor or paid service is needed.

```powershell
.\scripts\dev.ps1
```

This creates a virtual environment, installs packages, starts a workspace-owned PostgreSQL 17 cluster, applies migrations, publishes the catalog and runs FastAPI and Next. Pass `-ProductionBuild` to test the optimized UI locally. This flag leaves the API in local development mode. Stop a foreground run with Ctrl+C. PostgreSQL persists. Stop it separately with `.\scripts\postgres.ps1 -Stop` when finished.

If the application is already running, use it directly. To stop the detached preview created during initial delivery, use `.\scripts\stop-preview.ps1`. This checks the recorded process identity and leaves the database running. Do not start another app on occupied ports.

The project-local database is separate from any system PostgreSQL installation. The bootstrap creates random credentials in ignored files. Keep `.env`, `.local` and the private API source out of publicly served directories. To use an existing database, configure `.env` from [the example](.env.example) and follow [the manual startup procedure](docs/deployment/runbook.md).

## Find and submit flags

Open [Labs](http://localhost:3000/labs) to browse 50 challenges across six beginner, five intermediate and four advanced machines. Search by skill, filter by difficulty or expand a machine’s challenge list. Sign in, accept the use policy and start **Atlas** for file discovery or **Relay** for log analysis. Try **Quarry** for archive recovery or **Summit** for a multi-step restore.

Wait for **Running**, then enter `cat README` in the Linux console. Each machine has two to four objectives with optional hints. Select a flag in the output or paste the full `NX{…}` value into the form, then choose **Submit flag**. Check the clues carefully. Some records belong to other jobs or reports.

One session lasts 20 minutes. Rebooting or returning to Labs restores the starting files for the same session. Stop the machine to switch labs or get fresh flags. **Continue** keeps your completed challenges and creates a fresh session. **Review** lets you replay a completed machine. Each challenge earns credit once, separate from lesson XP.

Use **In progress** to find unfinished work. The most recently attempted unfinished machine appears first. Expand a row to see its brief, challenges, starts, submissions and the last activity date. **Capture history** shows each first solve. [Dashboard](http://localhost:3000/dashboard) and the learning export also include lab progress.

The first dev start or build downloads the pinned guest image and firmware. Later runs reuse verified copies. Each VM runs Linux in a dedicated browser worker with 128 MiB of guest RAM and no network adapter. The browser needs WebAssembly and Web Crypto. The API grades submissions and never receives your shell commands. See the [local operations guide](docs/deployment/runbook.md#browser-machines) for recovery.

## Operator access

There are no preset accounts or shared credentials. After registering and verifying your own account, an authorized operator with local database access can promote it. Replace the example email with that verified address.

```powershell
$env:PYTHONPATH = 'apps/api'
.venv\Scripts\python.exe -m nx.cli promote operator@example.org
```

Sign in again and open [Administration](http://localhost:3000/admin). Use `demote` to remove the role. Both actions invalidate the target’s sessions and record an audit event. The operator UI can suspend student access, inspect activity and review private contact requests. Platform administrators cannot suspend each other through the web UI.

In **Audit log**, filter by action, actor ID, subject or inclusive UTC dates. Copy account IDs from **Accounts**. Apply filters before exporting the current page of events. Keep audit exports private.

In **Lesson history**, search by lesson name or ID and expand a title to compare stored revisions. The export contains version metadata and the names of changed fields. Run `python -m nx.cli review` with the API environment before publishing reviewed content. This checks local source files without modifying the database.

## Verification

Use dedicated local development data with `AUTH_PROVIDER=local`, SMTP disabled and a private mailbox. The browser suite creates disposable accounts, tests the private mailbox and temporarily promotes its own test operator. It expects the native app at localhost:3000 and API at 127.0.0.1:8000 by default. Never point it at Firebase or a shared or hosted environment. See [isolated browser verification](docs/deployment/runbook.md#browser-machines) for alternate ports.

```powershell
.venv\Scripts\alembic.exe check
.venv\Scripts\ruff.exe check apps/api database tests scripts
.venv\Scripts\ruff.exe format --check apps/api database tests scripts
.venv\Scripts\mypy.exe apps/api
.venv\Scripts\python.exe -m pytest -q
.venv\Scripts\python.exe -m nx.cli review
node --test tests/unit/handshake.test.mjs tests/unit/calendar.test.mjs tests/unit/dns.test.mjs
npm run lint
npm run format:check
npm run typecheck
npm run build
npm run test:e2e
.venv\Scripts\python.exe tests/load/read.py
npm audit
.venv\Scripts\python.exe -m pip_audit -r apps/api/requirements.txt --no-deps --disable-pip
```

Run the browser and read checks with the services up. Stop a running optimized Next server before replacing its build. Playwright uses installed Microsoft Edge on Windows. On Linux install Chromium with `npx playwright install --with-deps chromium`. Pytest runs in a disposable schema of a loopback database named `nulvaryx_test`.

## Project map

| Area | Entry point |
| --- | --- |
| Requirements and phases | [Product brief](docs/product.md), [milestones](docs/plan.md), [current evidence](PROJECT_STATUS.md) |
| Enterprise continuation | [Roadmap](docs/enterprise-roadmap.md), [feature matrix](docs/feature-matrix.md), [architecture](docs/enterprise-architecture.md), [tracker](docs/implementation-tracker.md) |
| System | [Architecture](docs/architecture/overview.md), [database and ER diagram](docs/architecture/schema.md), [HTTP contracts](docs/api/contracts.md) |
| Interface | [Design system](docs/design-system.md), [web app](apps/web/src), [shared UI](packages/ui), [TCP engine](packages/visualization-engine) |
| Education | [Curriculum and publishing](docs/curriculum/publishing.md), [private catalog](content/courses/catalog.json) |
| Operations | [Deployment, backups and troubleshooting](docs/deployment/runbook.md), [threat model](docs/security/threat-model.md), [licenses](docs/architecture/licenses.md) |

Keep this pilot local. Hosted targets, remote shells and multi-machine networks remain disabled.
