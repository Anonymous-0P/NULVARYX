# Curriculum and publishing

The public catalog contains three short beginner paths, five subject courses, eleven distinct modules and lessons, eleven guided exercises, 23 scored questions and one interactive model. Each module currently contains one lesson. The ordering tables support reuse across paths. The module count within a path includes shared work.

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

## Linux practice cases

The cases use original fictional files inside an actual Linux guest. Atlas asks learners to list hidden entries and follow a handoff to the correct survey. Relay asks learners to filter delivery events and match a job ID across logs. Each case includes an in-guest brief, two objectives, optional hints and two server-checked receipts. An incorrect record can contain a plausible distractor. Reference commands in the [BusyBox manual](https://www.busybox.net/downloads/BusyBox.html) include `ls`, `cat` and `grep`.

Keep the private guest setup and grading logic outside the public course catalog. Review case changes with both positive and negative examples, verify both boots in the browser and preserve the semantics of previously earned objectives. Use a new machine slug for a materially different task. These exercises grant practice credit only.
