# NULVARYX delivery record

**First local milestone delivered. Phase 1 acceptance remains open for deployment and security review.** The first networking lesson is included as required for the initial deliverable. No later phase or public release is certified.

## Completed

- Inspected an empty Windows workspace, initialized the repository, defined the [product](docs/product.md), [architecture](docs/architecture/overview.md), [schema](docs/architecture/schema.md), [API](docs/api/contracts.md), [threat model](docs/security/threat-model.md), [design](docs/design-system.md), [milestones](docs/plan.md) and AGENTS.md before application code.
- Public website with custom interactive network, light and dark modes, keyboard search, public catalogs, three introductory career comparisons, guided practice, support inbox and pilot policies. Unavailable product pages explain limitations.
- FastAPI identity with Argon2id, opaque HTTP-only sessions, email verification and recovery, device revocation, deletion, profile export, server permissions and admin CLI. Sign-in and mail operations are throttled. Development mail stays in a private folder.
- Onboarding captures prior computing, networking, programming and Linux knowledge, goals, interests, role and time. Optional placement check, recommendation and path selection. Switching paths retains shared progress.
- Dashboard shows the next lesson, path completion, saved and recent lessons, attempts, streak, activity by UTC date and most recent passed check. No synthetic student history or professional readiness score.
- Five courses, 11 original modules and guided exercises, three short beginner paths and 23 scored questions. Versioned publisher validates content. Private notes, bookmarks and TCP state survive reload. Scoring records server-validated attempts and grants 100 XP once per lesson.
- Interactive TCP active open with independent sequence numbers, event inspection, play/pause, restart, bidirectional stepping, scrubbing, speed, fullscreen, prediction and reduced motion. The model does not use a real network.
- Administrator search, pagination, account suspension and restoration, session revocation, counts, JSON exports, audit log and private contact messages. No default operator credentials. Test accounts and messages were removed.
- [Labs](http://localhost:3000/labs) includes 15 Linux machine templates, 50 server-graded challenges, hints, catalog search, difficulty and progress filters, capture history, continuation and review. Activity and credit follow the learner across machines and appear on the dashboard and in the learning export.
- All 23 concept sections have inline practice games. Signed-in learners can earn one star per game, replay and resume unfinished sections from the dashboard. Guest practice stays in the current lesson.
- Private [study planner](http://localhost:3000/planner) with target dates and calendar download, [learning report](http://localhost:3000/report) with review queue and print layout, and administrator audit search.
- Personal dashboard, monthly agenda, [skill tree](http://localhost:3000/skills), [activity](http://localhost:3000/activity) and [private inbox](http://localhost:3000/notifications). See the [implementation tracker](docs/implementation-tracker.md) for continuation.
- Ten Alembic revisions, 36 mapped application tables, [physical ER diagram](docs/architecture/erd.md) and [OpenAPI snapshot](docs/api/openapi.json). Native startup scripts, CI workflow and [operations guide](docs/deployment/runbook.md).

## Decisions and in-progress work

The monorepo uses Next.js App Router, strict TypeScript, Tailwind, Radix primitives, Motion, TanStack Query, Zustand and self-hosted fonts. The API uses FastAPI, Pydantic, SQLAlchemy and PostgreSQL. The workstation runs PostgreSQL 17.12 directly on loopback with a private data store and same-origin API. Content is structured text with reviewed references and private grading data. There is no executable MDX.

Production acceptance, live infrastructure and institutional permissions remain gated. Only platform management and student operations are active. Remaining role records confer no privileged functionality. The security assessment path covers written authorization, boundaries and remediation using fictional cases.

## Original foundation checks

| Check | Local result |
| --- | --- |
| Alembic | Upgrade to 0003, schema comparison, clean upgrade → downgrade → upgrade on a disposable schema. Repeat catalog publish passed. |
| Pytest | 12 passed. Covers authenticated ownership, CSRF, reset and revocation, inputs, publication counts, grading all lessons, concurrent awards, simulation parameters, authorization, throttling and environment safeguards. |
| TypeScript model | 1 Node unit test passed over 9 start-value pairs. |
| Playwright in Edge | 8 passed in the optimized Next build. Includes full learner journey, repeated login, parameter persistence, path switch, email links, session management, admin operations, 25 small-screen routes, navigation, keyboard search, demo controls and automated accessibility checks. |
| Accessibility and layout | axe WCAG 2.0/2.1 A/AA rules on five public views in both themes and four signed-in mobile views. Corrected step contrast and packet labeling. Manually inspected screenshots including 390, 825, 1280 and 1440 px. No manual screen-reader or comprehensive cross-browser sign-off. |
| Toolchain | ESLint, Prettier checks, TypeScript, Next production build, Ruff lint and format, mypy, pip check and PowerShell syntax checks passed. |
| Dependencies | npm audit and pip-audit reported no known findings after the local pip upgrade. Direct dependency license metadata reviewed. No full distribution clearance. |
| Local read exercise | 120 successful loopback API requests from 8 concurrent clients, observed p95 105.7 ms. This small run is not a capacity benchmark. |
| Recovery | At revision 0002, cold archive restored to a separate loopback instance. All 29 public tables including Alembic and 238 rows matched. An active test session recovered its saved state after restart. The disposable rehearsal archive was removed. Revision 0003 subsequently passed migration and persistence tests. |
| Configuration | CI YAML parsed. Live health and published routes returned 200. Exported OpenAPI matched the live spec. Local database secret and URL prefix absent from browser JS. |

## Limits and infrastructure requirements

- The revised native CI has not been exercised on a hosted Linux runner. SMTP delivery, hosted HTTPS, proxy and secret integration, centralized monitoring, production backups and independent security testing remain unverified. Automated scans are partial evidence.
- The development pilot has a shared proxy peer limit, CLI maintenance, a local mail spool and a single application database owner. Registration conflicts can reveal an existing email. Secure local files, separate runtime and migration privileges, harden identity and review enrollment abuse before internet exposure. Passkeys, MFA, notification delivery and fully managed retention remain open.
- The course editor, full assessment rubrics, recurring schedules and reminders, advanced teaching models and professional competency evidence remain open. The current role explorer covers three introductory profiles. The full content targets remain in [the PRD](docs/product.md).
- The Linux console runs inside the learner's browser. Hosted targets, remote desktop, vulnerable workloads, terminal gateways, live SOC, ranges, competitions, collaboration, tenant workspaces, AI inference and certification remain closed. Local practice has no hosted isolation or anti-cheat certification.

## Next gates

1. Exercise the native CI workflow on a hosted runner. Complete manual keyboard, assistive technology and browser review, stricter identity protections, hosted mail tests and formal Phase 1 acceptance.
2. After approval, expand versioned safe visualizations, learning paths, assessments and reviewed authoring. Require evidence and accuracy checks before publishing.
3. Keep hosted VM infrastructure closed until there are dedicated hosts, licensed images, network isolation, quota and cleanup enforcement, emergency shutdown and independent acceptance. Later stages are tracked in [the sequence](docs/plan.md).

Windows PowerShell 5.1 started the native stack with the existing database. Homepage HTTP 200 and API health ok. Fresh cluster creation and the full suite were not rerun for this launcher change.

## Firebase Authentication increment

Configured the private local environment for nulvaryx-c07fb. Added Firebase email/password registration, login, verification, recovery and deletion, with separate UID-bound student profiles and one-hour app sessions. The existing offline fixture provider remains available. Migration 0005 was applied locally.

Alembic upgrade and check passed. The disposable schema upgrade, downgrade, upgrade and schema comparison passed in pytest. All 15 Python tests and the Node unit test passed. Ruff formatting and lint, mypy, ESLint, TypeScript, Prettier after formatting, and the Next production build passed. The local-provider Edge run initially had one port-specific assertion failure. All eight passed after adapting the temporary test copy to port 3101. A separate Edge test on port 3201 confirmed a real Firebase sign-in rejection and anonymous session. The project configuration request returned HTTP 200 for project 81921757531. Positive Firebase flows used test doubles. Live registration, successful login, email delivery, deletion and deployment remain untested. Concurrent machine work was outside this verification.

## Google sign-in increment

Added Firebase Google popup login and registration, shared onboarding redirects and Google confirmation for account deletion. No schema change. Local verification used isolated loopback ports.

Passed 20 Python tests, Alembic schema check and disposable migration cycle, Ruff lint and formatting, mypy, Prettier after CSS formatting, ESLint, TypeScript and production build. Eight Edge regression tests passed for account, student and public pages with the local provider. Two live Firebase Edge checks passed for popup navigation to Google and cancellation, and invalid password sign-in. API tests covered successful exchange with a test double, replay, stale authentication, provider and project mismatch, ownership and deletion. No live Google account was authenticated or deleted. The separate machine browser suite and deployment were outside this change.

## Native CI workflow repair

GitHub Actions run 51978417571 passed the build and browser checks, then failed the API image scan on setuptools 70.3.0 (CVE-2025-47273, fixed in 78.1.1). The native checkout removes the Dockerfiles. Its workflow now runs the pinned Trivy action against application dependency manifests with the existing fixable HIGH/CRITICAL failure threshold. The HTTP contract is unchanged.

Local verification passed on Windows. Trivy 0.70.0 reported zero qualifying findings for package-lock.json, apps/api/requirements.txt and tests/requirements.txt. npm audit and pip-audit passed. Prettier, ESLint, TypeScript, Ruff formatting and lint, mypy, one Node unit test and 19 Python tests passed, including the migration round trip and schema check. A clean npm install, production build, catalog publish and all nine Playwright tests passed using Edge and a disposable PostgreSQL schema. The updated workflow has not run on a hosted Ubuntu runner.

## Native Linux Labs and progress

The Windows application and CI configuration use native PostgreSQL, Python and Node. No Docker daemon or container build is used. Atlas and Relay introduced browser-local Linux with per-assignment boot data, owner checks, strict policy acceptance and server grading. The expanded [case catalog](docs/curriculum/publishing.md#linux-practice-cases) adds 13 machines and 46 challenges. All 15 use the same pinned Linux 6.8.12 runtime and distinct case files. One account can hold one 20-minute assignment. Commands execute only in the guest. The guest has loopback only, no host mounts and no remote shell service.

Revision 0006 preserves earlier solves and adds private counts of starts and graded submissions. Each correct challenge counts once. Restarting replaces the flags and keeps existing credit. Operators can disable new sessions, boot data and grading with `LOCAL_MACHINES=false`. Production keeps those operations disabled.

| Check | Windows result |
| --- | --- |
| Recovery and migrations | Before revision 0006 a separate cold restore matched all 31 tables including Alembic and 414 rows. Upgrade, comparison and a disposable upgrade → downgrade → upgrade passed. A separate fixture preserved a pre-existing Atlas credit and timestamp and confirmed the downgrade refuses to discard activity. |
| API and database | 23 Python tests passed. Coverage includes public projection, validation, all 50 objectives, concurrent starts and duplicate submissions, permission denials, ownership, expiry, disabled mode, deletion and private progress. Regenerated OpenAPI for 38 paths and the diagram for 31 application tables. |
| Browser | All 13 Playwright tests passed in Edge on the optimized build in 4.0 minutes with disposable local identities and a separate PostgreSQL schema. All 15 machines booted and all 50 intended flags were submitted through the UI. Tests also exercised loopback, local file writes and reset, replay rejection, corrupted firmware, capture history, continuation, dashboard totals, responsive layout and automated accessibility checks. |
| Toolchain | Production build, Prettier, ESLint, TypeScript, one Node unit test, guest asset verification, Ruff lint and format, mypy, pip check and PowerShell parsing passed. Prettier also wrapped long lines in the Google sign-in component. npm audit and pip-audit reported no known findings. |
| Native preview | Rebuilt with port 8000 as the API target and started the normal launcher with the configured identity provider. Labs and health returned 200. The live schema matched the snapshot. Anonymous machine state and learning progress returned 401. The 34 static JavaScript files checked contained no private case records, server Firebase key or database URL. Duplicate launch checks passed in PowerShell 7 and Windows PowerShell 5.1. |
| Local reads | Two runs each returned 120 successful responses with eight concurrent clients. Observed p95 was 827.4 ms and 279.4 ms respectively. This loopback check does not establish hosted capacity. |

These checks used the offline test provider. Live Firebase account creation, hosted CI, hosted machines, independent isolation review, accessibility sign-off and browsers beyond Edge were outside this increment. The local learner can inspect their own VM and boot media. Lab credit is for practice only.

## Interface refresh

The [visual system](docs/design-system.md) now uses warm white, charcoal, thin rules and a limited orange accent. New visitors start in light mode. Existing theme choices persist. The homepage links to study activities through a locally rendered globe, and the primary navigation now exposes Academy and search. Path illustrations recur in the dashboard and learning paths. Labs uses expandable rows with skill, difficulty, flag totals and a separate launch action. The dashboard puts lab progress directly below study activity. No HTTP schema, database, identity or grading change was required for this refresh.

- Windows checks passed for the optimized Next build, ESLint, Prettier, TypeScript, runtime file verification, the Node test, Ruff lint and formatting, mypy, pip check and 23 Python tests. Alembic is at 0006 with no pending schema changes. The disposable migration round trip passed.
- Edge on the optimized build passed 13 of 14 tests on the first run, including all 15 guest boots and 50 flag submissions. The remaining student journey expected the old order of difficulty and path title. It passed twice after targeting the path by name, including a rerun of the failed test. Tests used disposable local accounts and a separate schema.
- Automated accessibility checks covered seven public views in both themes, four mobile account and learning views, the signed-in machine list and Linux sessions. Verified keyboard focus, theme persistence, globe pause and resume, and no horizontal overflow in 176 layout checks across eight pages at 22 widths from 320–1920 px. Inspected desktop and mobile renders, including the signed-in dashboard and terminal. Live Firebase sign-in, browsers beyond Edge, screen-reader review and hosted deployment remain untested in this increment.
- Rebuilt the native preview with its normal API upstream. Edge on localhost:3000 confirmed the light default, globe asset and pause control, primary navigation, 15 expandable machine rows, 50 objectives, anonymous state denial and database health.

## In-lesson games

All 11 lessons now include a game after each section. The 23 boards cover six matching activities, five evidence selections, five classification exercises, four sequences and three numeric dials. Each allows retries and explains successful work. Learners can skip straight to the original guided exercise or knowledge check. Stars are practice records and do not affect XP, streaks or completion.

The publisher checks game IDs, section order and version alignment. FastAPI grades moves against the [private catalog](docs/curriculum/publishing.md#concept-games). Guests can practice until they leave or reload the lesson. A session is required to save. The dashboard resumes at an unfinished section and the account export includes stars. Runtime and tests used native Windows processes and loopback PostgreSQL without Docker.

| Check | Local outcome |
| --- | --- |
| Database and contracts | Pre-upgrade cold restore matched 32 tables including Alembic and 445 rows. Upgrade to 0007 and schema comparison passed. The disposable schema passed upgrade → base → head and refused a downgrade with earned stars. Generated 39 API paths and 32 application tables. |
| Python | 26 tests passed. Includes all 23 solves, malformed moves, missing games, foreign origin, unsigned writes, expired access, cross-account isolation, concurrent replay, account deletion and revision validation. Ruff lint and formatting passed on 33 files. Mypy passed on 17 sources. pip check passed. |
| Web | Optimized Next build, TypeScript, ESLint, Prettier, machine asset verification and the Node test passed. The 35 static text assets checked contained no game fixture path, private hint or explanation strings. |
| Edge | All 16 Playwright tests passed in 4.1 minutes with the optimized build, local provider and disposable schema. Covered all 23 games on a phone viewport, keyboard actions, hints, replay, guest reset, registration return, saved progress, dashboard continuation and the existing 15 Linux guests with 50 flag submissions. Automated accessibility checks included both themes and a selected game board. |
| Layout | 242 lesson page layouts passed overflow checks across 22 widths from 320 to 1920 pixels. Inspected light and dark renders on desktop and mobile, including the dial, timeline and sorting controls. |
| Local preview | Rebuilt with the normal API on port 8000. The localhost:3000 contract matched the snapshot, health passed and 23 boards aligned to 11 lessons without private grading fields. Anonymous progress returned 401. Edge verified a guest solve, next concept focus, reset on reload and 15 machine rows. Git diff whitespace checks passed. |

Live Firebase and Google account flows, other browser engines, physical touch devices, manual screen-reader testing, hosted CI and deployment remain untested in this increment. No production or isolation approval is implied.

## Study planning, learning reports and audit review

The signed-in workspace now connects the dashboard, planner and learning report. Students can assign one target date per unfinished lesson, reschedule, remove, filter by day, compare estimated minutes against a weekly goal and download upcoming dates as all-day calendar events. The dashboard shows the earliest unfinished target. Completion comes from the first passed check. The report uses the most recent result for review suggestions and retains earned credit after a later miss. The settings export retrieves the profile, progress and study plan for one authenticated principal.

Verified platform administrators can filter audit events by action, actor ID, subject and inclusive UTC dates, copy IDs and download the current results page. Filters travel in a JSON body. The existing audit list contract remains available.

| Check | Local Windows outcome |
| --- | --- |
| Recovery and schema | Before upgrading, a cold backup restored to a separate loopback server matched all 33 public tables including Alembic and 447 rows. Applied revision 0008 locally. Alembic current and check passed. The disposable upgrade → base → head cycle and refusal to discard saved plans passed. Regenerated 44 HTTP paths and the diagram for 33 application tables. |
| API | 33 Python tests passed, including session ownership, revocation, date validation, concurrent upserts, account deletion, retained credit, score projection, audit pagination and denial tests. Ruff formatting and lint passed for 38 files, mypy for 18 sources. pip check and pip-audit passed. |
| Web | Clean npm install, Prettier, ESLint, TypeScript, guest asset verification, optimized Next build and three Node tests passed. npm audit initially reported one moderate development dependency issue. Updated the nested minimatch from 11.0.23 to 11.0.31 and its glob dependency. Verified the installed version after npm ci. npm audit reported zero findings. npm warned about the existing ESLint 9 deprecation and install-script approvals. Node reported module-type detection for the calendar unit test. |
| Edge | First checks caught a calendar label mismatch and an audit selector matching a hidden option. Corrected the date buttons to use visible text with extra screen-reader detail and scoped assertions to the events table. All 19 tests passed in 2.7 minutes using the local provider and an isolated schema, including existing games and Linux machines. After the clean install and calendar file identifier change, rebuilt and reran planner, report and audit tests. All three passed. Includes retry after a failed save, calendar and JSON downloads, PDF rendering and automated accessibility checks. |
| Layout | 144 layout checks passed across planner, date editor and report at 24 widths from 320 to 1920 px in light and dark modes. Inspected desktop renders and the narrow dark planner. |
| Local preview | Health, homepage, planner, report, admin and 11-lesson catalog returned 200. The live OpenAPI matched the snapshot. Anonymous study plan, learning export, check history and admin audit requests returned 401. Checked 41 static browser assets for configured private keys, database markers and private catalog paths. No matches found. |

Calendar downloads are one-time snapshots. Reimporting may create duplicates. No reminders, synchronization or time tracking are enabled. Native calendar import, physical printing, live Firebase and Google sign-in, additional browser engines, manual screen-reader review, hosted CI, production load and independent security testing remain unverified. The pilot remains local. See the [runbook](docs/deployment/runbook.md#study-planner-reports-and-audit-search).

## Personal learning workspace

Resumed from `70ef7cf` at revision 0008. Added an owner-specific dashboard layout and tab, monthly planning with drag or edit, activity calendar, missions, badges, a skill tree and in-app notices. Saved layouts reject stale writes. The export includes the current workspace and notifications. Study dates, lesson credit and streak rules remain intact. Notifications apply only inside the application. The enterprise planning files were missing, so the [roadmap](docs/enterprise-roadmap.md), [architecture](docs/enterprise-architecture.md), [tracker](docs/implementation-tracker.md) and [feature matrix](docs/feature-matrix.md) now record the local baseline and the work still gated.

| Check | Local Windows outcome |
| --- | --- |
| Database | Cold restore compared 34 public tables including Alembic and 447 rows before the additive 0009 and 0010 upgrade. Current revision 0010 and schema comparison passed. Downgrade guards for saved preferences and notification states passed on a disposable schema. Generated 51 API paths and 36 application tables. |
| API and dependencies | 42 Python tests passed. Fixed a timezone-sensitive timestamp comparison in the activity test. Ruff and formatting passed on 49 files, mypy on 23 sources. pip check, pip-audit and npm audit passed. pip-audit recommends hashes for locked requirements. |
| Web | Prettier, ESLint, TypeScript, guest assets, optimized Next build and four Node tests passed. Node reported the existing calendar module type warning. After narrowing a checkbox selector and fixing in-flight preference feedback, all 22 Edge tests passed in 2.8 minutes using local identity and an isolated database schema. Tests include 23 games, 15 guests, owner settings, conflict handling, rescheduling, inbox actions and a new award. |
| Accessibility and layout | Automated accessibility scans on the five new or extended views passed at 320 px dark and 1366 px light. The dashboard, layout editor, month planner, activity, skill map, skill list and inbox passed 336 horizontal overflow checks at 24 widths from 320 through 3840 px in both themes. Inspected desktop and mobile renders. |

External notification delivery, live identity exchanges, manual screen-reader review, physical touch devices, other browser engines, hosted CI, load tests, isolation and independent security acceptance remain outside this local verification. See the [workspace runbook](docs/deployment/runbook.md#personal-workspace-verification).

## DNS educational model

Extended the existing [DNS lesson](http://localhost:3000/learn/dns) with a fixed lookup, referrals and TTL comparison based on the lesson’s [RFC 1034 reference](https://www.rfc-editor.org/rfc/rfc1034#section-5). The model uses a single cached A record, discards referrals, assumes no network delay and accepts only bounded numeric controls. No network queries are issued. The common lesson save queue retains the trace position in existing JSON. Tests cover TTL equality, expiry, owner access, cross-model denial and guest reset.

Local publication retained revision 1 and added revision 2. A transaction compared all mapped tables before committing. Only the DNS lesson pointer, a new content revision and a publication audit entry changed. No schema change was needed. The dedicated Edge test passed keyboard navigation, persistence and automated checks at 320 and 1366 px. Six Node and 44 Python tests passed. The optimized build, TypeScript, ESLint, Prettier, mypy and Ruff passed.

## Catalog validation and revision history

Added `python -m nx.cli review` and integrated it into publication and the CI definition. The local validation checks all 11 lessons across three paths. The administrator's **Lesson history** tab supports title or ID search, paging, keyboard expansion and a metadata export. Only a verified platform administrator can read revision metadata. Earlier lesson bodies and grading data stay server-side. No publishing capability or additional role was enabled.

| Check | Local Windows outcome |
| --- | --- |
| Backend | 46 Python tests passed, including unknown paths, repeated modules, mismatched game versions, unsafe references, invalid content, error privacy, authorization loss, paging and revision comparison. Automated upgrade → base → head and repeat publication ran on a disposable schema. Alembic current reported 0010 and check found no pending changes. Ruff formatting and lint passed on 51 files and mypy on 23 sources. |
| Web | TypeScript, Prettier, ESLint and optimized build passed. All six Node tests passed. Updated CI to include the DNS cases. The DNS diagram passed 48 additional overflow checks at 24 widths in both themes. The mobile operator journey passed keyboard interaction, export field checks and automated accessibility scanning. |
| Final browser run | All 23 Edge tests passed in 2.8 minutes with a disposable PostgreSQL schema, local authentication and mail isolated from the pilot. The test services stopped and the temporary schema was removed. |
| Restored preview | Rebuilt for the regular API and ran both services in managed sessions bound to loopback. The live definition matched 52 documented paths. Twelve pages returned 200, nine anonymous private reads returned 401 with no-store, and 47 browser assets passed private marker checks. The 11 lessons included 23 games, two models and no private grading fields. Edge verified the guest DNS cache hit, both DNS boards and login return links for Skills, Notifications and Activity. Git diff whitespace checks passed. |
| Loopback read check | 120 successful reads from eight concurrent clients, local p95 270.7 ms. Covers health, learning paths, the TCP lesson and courses. This is a local smoke check only. |

The pilot still needs human review of new curriculum, independently verified security and isolation controls, deployment rehearsal and production acceptance. Live provider sign-in, outbound delivery, additional browser engines, physical touch devices, manual assistive technology, hosted CI and production load were not tested.
