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
- Two Linux machines in [Labs](http://localhost:3000/labs). Atlas and Relay use temporary local VMs, four server-graded flags, private progress and per-account time limits.
- Five Alembic revisions, 30 mapped application tables, [physical ER diagram](docs/architecture/erd.md) and [OpenAPI snapshot](docs/api/openapi.json). Native startup scripts, CI workflow and [operations guide](docs/deployment/runbook.md).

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
- The course editor, full assessment rubrics, richer personal scheduling, advanced teaching models and professional competency evidence remain open. The current role explorer covers three introductory profiles. The full content targets remain in [the PRD](docs/product.md).
- The Linux console runs inside the learner's browser. Hosted targets, remote desktop, vulnerable workloads, terminal gateways, live SOC, ranges, competitions, collaboration, tenant workspaces, AI inference and certification remain closed. Local practice has no hosted isolation or anti-cheat certification.

## Next gates

1. Exercise the native CI workflow on a hosted runner. Complete manual keyboard, assistive technology and browser review, stricter identity protections, hosted mail tests and formal Phase 1 acceptance.
2. After approval, expand versioned safe visualizations, learning paths, assessments and reviewed authoring. Require evidence and accuracy checks before publishing.
3. Keep hosted VM infrastructure closed until there are dedicated hosts, licensed images, network isolation, quota and cleanup enforcement, emergency shutdown and independent acceptance. Later stages are tracked in [the sequence](docs/plan.md).

Windows PowerShell 5.1 started the native stack with the existing database. Homepage HTTP 200 and API health ok. Fresh cluster creation and the full suite were not rerun for this launcher change.

## Firebase Authentication increment

Configured the private local environment for nulvaryx-c07fb. Added Firebase email/password registration, login, verification, recovery and deletion, with separate UID-bound student profiles and one-hour app sessions. The existing offline fixture provider remains available. Migration 0005 is applied locally. The running development API requires a restart.

Alembic upgrade and check passed. The disposable schema upgrade, downgrade, upgrade and schema comparison passed in pytest. All 15 Python tests and the Node unit test passed. Ruff formatting and lint, mypy, ESLint, TypeScript, Prettier after formatting, and the Next production build passed. The local-provider Edge run initially had one port-specific assertion failure. All eight passed after adapting the temporary test copy to port 3101. A separate Edge test on port 3201 confirmed a real Firebase sign-in rejection and anonymous session. The project configuration request returned HTTP 200 for project 81921757531. Positive Firebase flows used test doubles. Live registration, successful login, email delivery, deletion and deployment remain untested. Concurrent machine work was outside this verification.

## Google sign-in increment

Added Firebase Google popup login and registration, shared onboarding redirects and Google confirmation for account deletion. No schema change. The existing development API still needs restart. Local verification used isolated loopback ports.

Passed 20 Python tests, Alembic schema check and disposable migration cycle, Ruff lint and formatting, mypy, Prettier after CSS formatting, ESLint, TypeScript and production build. Eight Edge regression tests passed for account, student and public pages with the local provider. Two live Firebase Edge checks passed for popup navigation to Google and cancellation, and invalid password sign-in. API tests covered successful exchange with a test double, replay, stale authentication, provider and project mismatch, ownership and deletion. No live Google account was authenticated or deleted. The separate machine browser suite and deployment were outside this change.

## Native CI workflow repair

GitHub Actions run 51978417571 passed the build and browser checks, then failed the API image scan on setuptools 70.3.0 (CVE-2025-47273, fixed in 78.1.1). The native checkout removes the Dockerfiles. Its workflow now runs the pinned Trivy action against application dependency manifests with the existing fixable HIGH/CRITICAL failure threshold. The HTTP contract is unchanged.

Local verification passed on Windows. Trivy 0.70.0 reported zero qualifying findings for package-lock.json, apps/api/requirements.txt and tests/requirements.txt. npm audit and pip-audit passed. Prettier, ESLint, TypeScript, Ruff formatting and lint, mypy, one Node unit test and 19 Python tests passed, including the migration round trip and schema check. A clean npm install, production build, catalog publish and all nine Playwright tests passed using Edge and a disposable PostgreSQL schema. The updated workflow has not run on a hosted Ubuntu runner.
