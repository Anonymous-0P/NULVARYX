# Enterprise implementation tracker

## Starting point

Commit `70ef7cf` delivered study planning, learning reports and administrator audit search at Alembic 0008. The checkout was clean, the application and database were running on loopback, and the schema matched its models. This file and the other three enterprise planning documents were absent. The reconstructed plan uses the project brief, delivery record and existing release gates.

## Phase 1 · Learning workspace

| Increment | Status | Evidence or next step |
| --- | --- | --- |
| Existing planner, report, audit filters and export | Completed | Keep the weekly calendar, score history, audit interface and owner-scoped export. See [delivery record](../PROJECT_STATUS.md). |
| Enterprise planning files | Recorded | [Roadmap](enterprise-roadmap.md), [feature matrix](feature-matrix.md) and [architecture](enterprise-architecture.md) distinguish pilot capabilities from gated work. |
| Notification center · 0009 | Implemented locally | Owner-scoped preferences, read, archive, restore and suppress. Reminder transitions, simultaneous writes, revocation and deletion covered in `test_notifications.py`. |
| Dashboard and workspace preferences · 0010 | Implemented locally | Owner-specific order, visibility, initial tab and planner view. Concurrent first writes, stale layouts, invalid input and deletion covered in `test_workspace.py`. |
| Skill map | Implemented locally | All published lessons, optional connections, current course evidence, path-first suggestions and list alternative. See `test_skills.py`. |
| Activity and challenges | Implemented locally | UTC practice calendar, daily and weekly goals, five levels and six badges derived from first credits. See `test_activity.py`. |
| Planner extensions | Implemented locally | Month grid, day selection, agenda filters and drag to edit with keyboard alternative. See `calendar.test.mjs` and `workspace.spec.ts`. |
| Integrated checks | Passed locally | Database comparison, 42 Python tests, four Node tests, formatting, lint, types, optimized build, all 22 Edge tests and 336 overflow checks passed. See [verification](../PROJECT_STATUS.md#personal-learning-workspace). |

## Academy · local work

| Increment | Status | Evidence or next step |
| --- | --- | --- |
| DNS lookup and cache model | Implemented locally | DNS revision 2 retained revision 1, assessment records and game IDs. Only the DNS lesson pointer, new revision and publication audit changed. Verified six Node and 44 Python tests and the dedicated Edge journey. |
| Catalog validation and lesson history | Implemented locally | Added read-only source checks to the CLI and CI definition, validation before publication, and verified administrator history with paging, search and metadata export. Denial, revision comparison and error privacy tests passed. |
| Integrated verification | Passed locally | 46 Python tests, six Node tests, 23 Edge journeys, lint, formatting, types, migrations and optimized build passed. The normal loopback preview matches the 52-path contract. See [final evidence](../PROJECT_STATUS.md#catalog-validation-and-revision-history). |

The next Academy work is private drafting and independent content review. Keep review decisions separate from publishing, enforce permissions before exposing drafts and retain authored work on conflict. Later product areas and hosted access remain subject to the original acceptance sequence.

Keep the local pilot closed to public traffic. Enterprise increment numbering is separate from the release gates in [the project plan](plan.md).
