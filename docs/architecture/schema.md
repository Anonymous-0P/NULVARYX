# Relational design

The [generated physical ER diagram](erd.md) includes the full current schema, including the standalone throttling counters and operator inbox. Refresh it and the API snapshot with `python scripts/contracts.py` using the API environment.

Use PostgreSQL with UTC instants and foreign keys. Use application-generated opaque IDs for accounts and session handles, stable slugs for published content, and composite keys for per-user state. A path orders reusable modules. Each module belongs to a course. Store an immutable snapshot of each published lesson version. Changes to the assessment contract require a new slug or an explicit migration. The publisher and migration history are independent of learner writes.

```mermaid
erDiagram
  users ||--o| user_profiles : personalizes
  users ||--o{ sessions : holds
  users ||--o{ email_tokens : receives
  users ||--o{ user_roles : assigned
  roles ||--o{ user_roles : grants
  roles ||--o{ role_permissions : includes
  permissions ||--o{ role_permissions : allows
  users ||--o{ organization_members : joins
  organizations ||--o{ organization_members : scopes
  learning_paths ||--o{ enrollments : offers
  users ||--o{ enrollments : chooses
  learning_paths ||--o{ learning_path_modules : orders
  modules ||--o{ learning_path_modules : appears
  courses ||--o{ modules : groups
  modules ||--o{ lessons : contains
  lessons ||--|{ lesson_versions : records
  lessons ||--|| quizzes : assesses
  quizzes ||--|{ questions : asks
  questions ||--|{ question_options : accepts
  quizzes ||--o{ quiz_attempts : scores
  users ||--o{ quiz_attempts : submits
  users ||--o| machine_runs : reserves
  users ||--o{ machine_solves : earns
  users ||--o{ machine_activity : attempts
  quiz_attempts ||--|{ quiz_responses : records
  users ||--o{ lesson_progress : earns
  lessons ||--o{ lesson_progress : tracks
  users ||--o{ planned_lessons : schedules
  lessons ||--o{ planned_lessons : targets
  users ||--o{ game_stars : earns
  lessons ||--o{ game_stars : groups
  users ||--o{ bookmarks : saves
  lessons ||--o{ bookmarks : marked
  users ||--o{ student_notes : writes
  lessons ||--o{ student_notes : annotates
  users o|--o{ audit_logs : acts
```

Profile → current path is optional before onboarding. Enrollment, lesson progress, bookmarks and notes use unique owner and resource pairs. Completion is monotonic. A passing attempt sets the first completion instant atomically. Points and weekly activity derive from these rows. Session and mail tokens persist only as digests. Index expiry, ownership, catalog order, event timestamps and membership. Deleting a user cascades through private data and detaches audit actor references.

## Browser machine records

Revision 0004 uses the owner as the primary key of `machine_runs` and a unique random ID as its public handle. The private random seed reproduces the same exercise during a timed assignment. Start serializes on the user row and grading and stop lock the owned run. Expiry is indexed for pruning. `machine_solves` has a composite primary key across owner, machine and objective. Conflicting inserts preserve the original credit timestamp. No submitted text or command history is stored. Both tables cascade on account deletion.

Revision 0006 widens the objective constraint to 1–4 and adds `machine_activity`, keyed by owner and machine. Start and grade transactions increment counters atomically and set the most recent activity time. No historical counts are inferred. Deletion cascades to these rows. Completion and totals derive from the validated catalog and first credits. Keep machine identifiers and objective order stable across deployments.

Revision 0007 adds `game_stars`. The composite primary key covers learner, lesson and stable game ID. A first solve inserts a timestamp and touches lesson recency in one transaction. Conflicting inserts preserve the first timestamp. Both foreign keys cascade on deletion. Moves and failed attempts are discarded. Counts include only available games in published revisions. Shared lessons retain credit across paths.

The DNS lesson uses content revision 2. Its existing `lesson_progress.simulation` JSON field holds the DNS model name, TTL, elapsed seconds and trace position. The existing TCP pair stays valid. Validation is bound to the published visual. No new column or conversion of old records is required.

The administrative history compares consecutive stored `lesson_versions.content` values by lesson and version. Only known field names appear in the comparison. The lesson title and publication status describe the current `lessons` row. The history does not reconstruct deleted text or track changes to the separate files for practice games.

## Study dates

Revision 0008 adds `planned_lessons` keyed by user and lesson. Both foreign keys cascade on deletion. A checked DATE stores a target day and TIMESTAMPTZ records the last change. A PostgreSQL upsert handles concurrent requests for one lesson. Moving a date never changes the completion timestamp. Reads join progress on both keys and exclude unpublished lessons. Switching paths retains dates. Reports read existing attempts and completion records without persisting extra copies.

## Workspace and reminders

Revision 0009 adds `notification_preferences` with three category flags per account and `notification_states` with one row per owner and source (lesson or badge). The event identifier binds owner, source, kind, day and timestamp. A state applies only to the matching event. A new state replaces the previous one for its source. Deletion stores a suppression marker. The feed reads learning evidence on demand and stores no duplicate titles, dates or message bodies.

Revision 0010 adds `workspace_preferences` with an ordered JSON list of visible widgets, opening tab, calendar view and positive revision. The API validates widget names and uniqueness. An absent row represents revision zero. A row lock on the owner serializes the initial insert and later updates. Both revisions cascade on account deletion and refuse a downgrade that would discard rows.

Skills, levels, badges and practice counts are read models over existing course, progress, game, machine and attempt records. No parallel XP ledger or public badge identifier is created.

## Planned extensions by aggregate

Add course versions, prerequisites and versioned visualizations when publishing moves into the app. Lab templates own versions, machine definitions, images, tasks, hints and validators. A lab session references an owner, quota, provider and template version. Jobs, networks, instances, usage and submissions reference the session. Range templates own edges and nodes. Instances own timelines, alerts, cases and evidence. Competency evidence links an assessment attempt to career requirements and certificates. Teams and competitions own participants and validated submissions. Organizations own departments, classes, assignments, exams and grades. Add matching tenant keys and policies in the migration that enables each aggregate. No unimplemented feature gains permissions by default.
