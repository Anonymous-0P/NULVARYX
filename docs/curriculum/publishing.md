# Curriculum and publishing

The public catalog contains three short beginner paths, five subject courses, eleven distinct modules and lessons, eleven guided exercises, 23 concept games, 23 scored questions and a TCP model. Each module currently contains one lesson. The ordering tables support reuse across paths. The module count within a path includes shared work.

| Path | Sequence | Evidence |
| --- | --- | --- |
| Cybersecurity Foundations | Storage → IP addressing → DNS → TCP → access | File persistence, first-hop selection, TTL reasoning, connection sequence and least privilege |
| SOC Analyst | TCP → log review → triage → handoff | Sequence prediction, UTC timeline, corroboration and concise incident communication |
| Ethical Hacking | Access → written scope → trust boundaries → control report | Document-only review, permission decisions, escalation and corrective action. No live targets. |

These are introductions. The platform checks knowledge and records practice. Written exercises are self-guided. A complete path does not certify workplace competence. The optional placement score influences only the suggested starting point.

## Teaching model

The model follows the ordinary active open in [RFC 9293 §3.5, Figure 6](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.5). The client and server choose independent starting values. Each SYN consumes one sequence position. The final empty ACK does not. The displays show states after delivery of the selected segment. No loss, retransmission, options, simultaneous opening, application payload or encryption is modeled. The client and server icons inspect fixed illustrative ports. The controls never contact a target.

## Edit and verify

1. Keep drafts out of `content/courses/catalog.json`. Develop original explanations in a private working copy. Record a primary HTTPS reference. Confirm redistribution rights before adding media.
2. Choose a stable slug, course, version, estimate, objective, prerequisite, two or more explanatory sections, a practical exercise, a hint, a glossary and at least two choice questions. Each question has distinct options, a zero-based private key and corrective feedback. Keep the repository private if the assessment keys must remain confidential.
3. Add the module ID to the intended ordered path. Keep published identifiers stable. Bump the version before changing lesson content. A changed grading contract requires a new slug or reviewed migration. A catalog update that reorders occupied positions may need a migration.
4. In a local checkout, run `alembic upgrade head` and `python -m nx.cli publish` with `PYTHONPATH=apps/api`. The CLI uses one transaction. Re-publishing the same revision does not duplicate questions. Omitted lessons are hidden. Keep the private catalog outside the web build and public files.
5. Run the full test suite and review the API projection, beginner clarity, accuracy and accessibility. Update the assertions for revised counts. Test a wrong answer, a pass, a repeat pass and a path change.

The score contract requires a valid option for every question in a published quiz. A passing attempt sets completion once. XP equals 100 times the number of distinct completed lessons. The seven-day activity panel counts submitted checks in UTC. The streak continues from yesterday if no check has been submitted yet today. Notes, bookmarks and model settings are private per learner and lesson.

## Concept games

The reader follows each explanation with one playable model. The five activities ask learners to pair items, order events, classify records, select evidence or adjust a numeric dial. The games reuse the concepts and references in the lesson. Learners can skip, retry or replay without changing quiz scores. Stars are independent of XP.

Maintain the server-only `content/courses/games.json` alongside the lesson catalog. Pin each game set to the lesson version. Supply unique game IDs, the exact section headings in reading order, a task, a valid board, a private solution, a hint and a reason for the correct result. Check each task against its lesson and review every alternative for ambiguity. Refer to the [move contract](../api/contracts.md#concept-games). Keep the game ID stable for copy edits. Give materially changed tasks a new ID so old credit does not apply to new work. Restart the API after changing the private file.

Publication rejects missing games, duplicate IDs, section mismatches and invalid boards. Run the API suite and `tests/e2e/games.spec.ts` against disposable local accounts. These tests play every game, exercise keyboard navigation and confirm that saved credit survives replays. Do not copy the private fixture into web source, public directories, logs or screenshots.

## Linux practice cases

These 15 cases use original fictional files inside a real Linux guest. Each includes a brief in `/case/README`, two to four challenges, optional hints and plausible distractors. Learners use the console to identify relevant records and submit their receipts. The server grades each of the 50 challenges independently, in any order. A learner can repeat a machine for practice. Only the first correct submission earns credit. Lesson XP and credentials are independent.

| Machine | Level | Practice goal | Flags |
| --- | --- | --- | ---: |
| Atlas | Beginner | Discover hidden files and follow a survey handoff | 2 |
| Relay | Beginner | Match a successful delivery to the audit log | 2 |
| Beacon | Beginner | Resolve current and previous release links | 3 |
| Drift | Beginner | Sort a UTC event timeline to locate an outage | 3 |
| Ember | Beginner | Interpret owner, group and other mode bits | 3 |
| Grove | Beginner | Compare line counts, byte counts and observations | 3 |
| Orbit | Intermediate | Filter valid CSV readings and compare numeric columns | 3 |
| Quarry | Intermediate | Restore a sample and follow its shipping manifest | 3 |
| Delta | Intermediate | Compare configuration files with a change register | 4 |
| Echo | Intermediate | Count duplicate arrivals and identify a missing ID | 4 |
| Frost | Intermediate | Follow a transfer through rotated compressed logs | 4 |
| Harbor | Advanced | Check a delivery against a checksum manifest | 4 |
| Iris | Advanced | Compare grants to a fictional access policy | 4 |
| Kepler | Advanced | Correlate an import failure, storage usage and retry | 4 |
| Summit | Advanced | Restore a verified snapshot and trace a signed run | 4 |

Use the [BusyBox manual](https://www.busybox.net/downloads/BusyBox.html) for command references. Check the actual image for supported options. Its `tar` needs a separate `gzip -dc` step for compressed input.

Keep the reviewed case data in `content/labs/cases.json` outside the web build. The API validates that file at startup. The public projection exposes only metadata, titles and hints. Paths must be relative to `/case`. Each private record marker occurs once, each objective references a distinct marker and each case needs a distractor. Treat case files as data. Only the fixed guest init routine sets up permissions, links, archives and manifests. Never execute learner input on an application host.

Keep machine names and one-based objective order stable. Use a new identifier or reviewed migration for a materially changed task. Preserve previously earned credit. Review both positive and negative records, update the browser checks in `tests/e2e/machines.spec.ts` and `tests/e2e/lab-cases.spec.ts`, then verify that every guest boots and every intended record is accepted. Regenerate the HTTP schema when the allowed machine IDs change.
