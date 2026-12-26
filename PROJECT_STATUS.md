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
- Three Alembic revisions, 28 mapped application tables, [physical ER diagram](docs/architecture/erd.md) and [OpenAPI snapshot](docs/api/openapi.json). Local startup scripts, Compose, a CI workflow and [operations guide](docs/deployment/runbook.md).

## Decisions and in-progress work

The monorepo uses Next.js App Router, strict TypeScript, Tailwind, Radix primitives, Motion, TanStack Query, Zustand and self-hosted fonts. The API uses FastAPI, Pydantic, SQLAlchemy and PostgreSQL. New services are deferred until needed. The current app is a modular service with a private data store and same-origin API. A real loopback PostgreSQL 17.12 instance substitutes for the missing Docker runtime on this workstation. Content is structured text with reviewed references and private grading data. There is no executable MDX.

Production acceptance, live infrastructure and institutional permissions remain gated. Only platform management and student operations are active. Remaining role records confer no privileged functionality. The security assessment path covers written authorization, boundaries and remediation using fictional cases.

## Tests actually run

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
| Configuration | Compose YAML validated against the Compose JSON schema. CI YAML parsed. Live health and published routes returned 200. Exported OpenAPI matched the live spec. Local database secret and URL prefix absent from browser JS. |

## Limits and infrastructure requirements

- Docker is unavailable here. Compose runtime, Linux CI, container builds and image scans have not been run. SMTP delivery, hosted HTTPS, proxy and secret integration, centralized monitoring, production backups and independent security testing remain unverified. Automated scans are partial evidence.
- The development pilot has a shared proxy peer limit, CLI maintenance, a local mail spool and a single application database owner. Registration conflicts can reveal an existing email. Secure local files, separate runtime and migration privileges, harden identity and review enrollment abuse before internet exposure. Passkeys, MFA, notification delivery and fully managed retention remain open.
- The course editor, full assessment rubrics, richer personal scheduling, advanced teaching models and professional competency evidence remain open. The current role explorer covers three introductory profiles. The full content targets remain in [the PRD](docs/product.md).
- No lab provider, shell, remote desktop, target, vulnerable workload, terminal gateway, live SOC, range, CTF service, collaboration service, tenant workspace, AI inference or certification system is active. No VM images or model weights were acquired. No tenant, hypervisor, worker, quota, terminal or lab network isolation claims are made.

## Next gates

1. Exercise Compose, CI and image scans on a Docker runner. Complete manual keyboard, assistive technology and browser review, stricter identity protections, hosted mail tests and formal Phase 1 acceptance.
2. After approval, expand versioned safe visualizations, learning paths, assessments and reviewed authoring. Require evidence and accuracy checks before publishing.
3. Keep live infrastructure closed until there are dedicated hosts, licensed images, network isolation, quota and cleanup enforcement, emergency shutdown and independent acceptance. Later stages are tracked in [the sequence](docs/plan.md).
