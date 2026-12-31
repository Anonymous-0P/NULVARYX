# HTTP contract

Base path `/api/v1`. JSON bodies, opaque HTTP-only session cookie, exact browser Origin and `X-Nulvaryx: 1` on all unsafe methods. No bearer tokens in local storage. Private responses are uncacheable. Anonymous access is explicit. The generated OpenAPI schemas are the field-level reference. Errors use a detail field, HTTP 401 for sign-in, 403 for policy, 404 for absent resources, 409 for conflicts, 422 for invalid input and 429 for throttling.

The web layout reads the optional `nx_theme` cookie for presentation only. Neither theme selection nor client-side catalog filtering changes authorization or grading.

| Route family | Contract | Access |
| --- | --- | --- |
| GET health | Database readiness | Public |
| POST auth/register, login | Email, password, name on registration → new session | Public |
| POST auth/forgot, reset, verify | Email or one-use token plus replacement password when needed | Public |
| GET users/me | Current account and path or JSON null for an anonymous visitor | Optional session |
| GET users/me/export | Account, learning summary, study plan, workspace and current notifications | Session owner |
| GET, PUT users/me/workspace | Dashboard layout and planner default with revision check | Session owner |
| GET progress/skills, progress/activity | Published skill tree and private practice evidence | Session owner |
| GET notifications | Active notices, category preferences and number unread | Session owner |
| PUT notifications/preferences, POST notifications/read-all | Replace category choices or mark enabled notices read | Session owner |
| PATCH, DELETE notifications/{ident} | Change state or suppress a current event | Session owner |
| GET auth/sessions, DELETE auth/sessions/{id}, POST auth/logout, auth/resend | Devices, revocation and verification. Logout is idempotent. | Session owner |
| POST learning-paths/recommend, learning-paths/placement | Profile inputs return a recommendation. Three placement answers return a score. | Public recommendation, signed-in placement |
| PUT users/me/profile | Validated experience, preferences and selected path → new active enrollment | Session owner |
| DELETE users/me | Password-confirmed account deletion | Session owner |
| GET learning-paths, courses, modules, lessons, visualizations | Ordered published projections without assessment keys | Public |
| GET progress | Current path, saved records, completion evidence, recent activity, stars, game_counts, machine_solves and labs | Session owner |
| GET progress/checks | Attempt counts and up to five recent scores per published lesson | Session owner |
| GET study-plan | Scheduled published lessons with dates and completion | Student and owner |
| PUT study-plan/{lesson_id}, DELETE study-plan/{lesson_id} | Set a target date or remove the current account's date | Student and owner |
| POST lessons/{key}/games/{game_id} | Validate a practice board and return feedback. First signed-in solve earns a star. | Public practice or session owner for saving |
| GET machines/catalog | Machine names, IDs, difficulty, topics, briefs and challenge titles with hints | Public |
| GET machines | Enabled state, server clock, session duration, current assignment or null, solves and labs | Student permission |
| POST machines/start | Machine slug and policy acceptance → new assignment | Student permission |
| POST machines/{run_id}/boot | Empty JSON object → private Linux initramfs, application/octet-stream | Student and owner |
| POST machines/{run_id}/flags | A single flag → matched objective or null and newly_solved | Student and owner |
| DELETE machines/{run_id} | Empty JSON object → terminate assignment and invalidate its flags | Student and owner |
| PUT lessons/{id}/state | Optional note, bookmark, playback position and validated simulation inputs → persisted state | Session owner |
| POST quizzes/{id}/attempts | Question and option IDs → pass status, per-question feedback and progress | Session owner |
| GET admin/overview, users, audit | Counts, searchable paginated accounts, events | Platform permission |
| GET admin/lessons/history | Paginated lesson revision metadata and changed field names | Platform permission |
| POST admin/audit/search | Exact filters and inclusive UTC dates, with paginated events and action choices | Platform permission |
| PATCH admin/users/{id} | Access status → revoked sessions, audit entry | Platform permission |
| POST contact | Category, reply address and message → local inbox reference | Public, throttled |
| GET admin/inbox, DELETE admin/inbox/{id} | Review and remove requests. Both operations produce audit entries. | Platform permission |

See the [exported OpenAPI schema](openapi.json) and [local live definition](http://localhost:3000/api/v1/openapi.json). The API groups use an exact request origin and JSON, including an empty object for bodyless writes. Keep the body at or below 65,536 bytes and provide Content-Length. Registration, machine start and contact creation return 201. Other successful operations return 200. Anonymous session lookup returns null. Error bodies contain a generic detail string. Malformed or oversize requests can produce 400, 413 or 415. Limit errors provide Retry-After in seconds.

Admin account and inbox pages contain up to 10 records. Audit pages contain up to 20. Use a one-based page query parameter and an optional account search term q of up to 80 characters. The server requires a verified, active user with platform.manage. Admin routes protect other platform administrators. The current catalog fits in one response. All student resources use the current session principal. The service accepts no client-provided completion or XP values.

Notes are plain text up to 5,000 characters. Empty text removes a note. A missing field leaves its value alone. A lesson visit can save an empty object. The TCP model persists steps 0 to 3 and a pair of allowed starting values. A quiz request maps every question ID to exactly one option ID. Answers from another question or lesson are rejected. The response returns earned points and hints for missed items.

The DNS lesson uses `content.visual = "dns"`. PUT its `state` with `{"simulation":{"model":"dns","ttl":60,"elapsed":30,"position":9}}`. TTL accepts 30, 60 or 120 seconds. Elapsed time is an integer from 0 to 180 in multiples of 15. Trace position 0 is the initial state, 1–8 cover the first lookup and 9 begins the repeat. A cache hit ends at 10. At or after expiry the trace ends at 16. The separate `step` property remains exclusive to TCP. Cross-model, malformed and out-of-range states return 422 before any writes. Read saved settings from the lesson record in `progress`. Viewing either model earns no credit.

## Study dates, reports and exports

`GET study-plan` returns `{items: [{lesson_id, day, completed_at, updated_at}]}` ordered by day and lesson ID. Dates are calendar days. The interface uses UTC to decide what is due today. Timestamps are timezone-aware. A null completion means the lesson has yet to be passed.

Send `{"day":"2028-02-29"}` to PUT with an exact YYYY-MM-DD date from 2000-01-01 through 2100-12-31 inclusive. Repeating the same day leaves the timestamp unchanged. A different date replaces that lesson's date. An unknown or unpublished lesson returns 404. DELETE accepts `{}` and succeeds even if the caller has no such entry. Mutations return a message. Neither operation writes to progress.

`GET progress/checks` returns an array of `{lesson_id, title, attempts, recent: [{score, total, created_at}]}`. Each attempted published lesson appears once, in descending order of latest attempt. The API returns the five latest scores per lesson newest first. It provides no answers or option IDs. The review queue uses the latest result even when a prior pass earned permanent credit.

`GET users/me/export` returns `account`, `learning`, `study_plan`, `workspace` and `notifications` using the same owner and projections as the individual resources. A user without the student role receives an empty plan and no study reminders. The calendar file and print view are generated locally. There is no external calendar connection or share URL.

## Personal workspace

`GET users/me/workspace` defaults to `{"widgets":["study","games","labs","record","activity","skills"],"start_tab":"path","calendar_view":"week","revision":0}`. PUT the full object with one to six distinct visible widgets in display order, a starting tab of `path`, `bookmarks` or `recent`, and `week` or `month`. Use the integer revision from GET. A changed layout increments it. Repeating an unchanged current layout leaves it intact. On 409, fetch the current layout before reapplying edits.

`GET progress/skills` returns `items` and a nullable `recommended_id`. Each published lesson appears once with course, goal, prerequisite, an optional suggested predecessor, start and completion evidence, and earned and available stars. Recommendations prefer unfinished lessons in path order, then catalog order. A link supplies optional background and never grants or blocks access.

`GET progress/activity` returns UTC `today`, `days` from the Monday twelve weeks ago through today, daily missions, weekly challenges, badges, XP, level and nullable next level threshold. Each day includes attempts, passes, first stars and first flags. Practice includes repeated attempts. Passing three distinct lesson checks and practicing on three days are separate weekly goals. First credits establish achievement dates at one and three lessons, one and five stars, and one and five flags. Levels start at 0, 100, 300, 600 and 1,000 XP. Lesson credit remains 100 XP once.

## In-app notices

`GET notifications` returns `items`, `unread` and `preferences`. Items contain an opaque ID, lesson or badge ID, title, UTC day, kind and state. Incomplete published student targets appear at most seven days ahead and remain until completed or removed. A changed target or transition from `upcoming` to `today` or `overdue` produces a new event. A first pass replaces the reminder with `completed`. Milestones produce `badge` notices. Only enabled categories and current events appear, including archived items.

PUT `notifications/preferences` with all three booleans `reminders`, `completions` and `badges` (initially true). POST `notifications/read-all` with `{}` to mark visible unread items read across categories. PATCH `notifications/{ident}` with `{"state":"read"}`, `unread` or `archived` as the state. DELETE with `{}` suppresses the current event while preserving underlying records. All writes return a message. Refresh the feed for current counts. Foreign, suppressed, disabled and stale event IDs return 404.

## Administrator audit search

For catalog changes, `GET admin/lessons/history` accepts optional `q` (literal case-insensitive ID or title substring, up to 80 characters) and `page` (1–10,000). It returns `total` and up to ten lessons in title and ID order. Each item includes the current title, publication flag, version and a descending list of saved revisions. A revision contains the version, creation time, section count, model name, previous stored version and names of changed content fields. Earlier content bodies, test answers and game solutions are excluded. A fresh database may start at a version above one. The first stored revision has no predecessor. This endpoint has no mutation counterpart.

`POST admin/audit/search` keeps search terms out of the URL. Use an empty object for the first page or combine exact filters. Optional fields are `action` (1–80 lowercase letters, digits, dots or hyphens), `actor_id` (32 lowercase hexadecimal characters), `subject` (1–80 letters, digits, underscores or hyphens), and inclusive `start` and `end` UTC dates in YYYY-MM-DD. Omit unused filters or send null. The optional `page` is an integer from 1 through 10000. A reversed date range returns 422.

The result has `items` (up to 20 existing audit events, newest first with ascending ID for ties), `has_next` and `actions` (all distinct action choices). Page offsets may shift as new activity arrives. The original `GET admin/audit` still returns an array. Both endpoints require a verified platform administrator.

## Concept games

`GET lessons/{key}` includes `games` in section order. Each board supplies `id`, `section`, `kind`, `title`, `instruction`, `items`, `slots` and an optional `dial` with inclusive `min`, `max` and `unit`. The API withholds grading data.

Send `moves` as one to eight integers and `save` as a required boolean. Use zero-based indices into the original arrays even after shuffling the display. A match maps each slot to one unique item. An order lists all items chronologically. A sort assigns one slot to each item with reuse allowed. A collection is a nonempty proper subset of distinct items in any order. A dial takes a single integer in range. Reject unknown fields, malformed moves and unpublished games. Throttle at 120 submissions per minute per account or anonymous peer.

The result has `solved`, `awarded` and `feedback`. A miss gives a hint and a solve gives an explanation. Practice with `save=false` never changes learner records. Saving requires a valid session and returns 401 on expiry. Replays cannot earn duplicate stars. `GET progress` returns `game_counts` by published lesson and `stars` with `lesson_id`, `game` and `created_at` for the current account and available boards. Only quizzes affect XP, streaks and lesson completion.

Later groups require a specific permission model, migrations, schemas and integration tests before routing. Never advertise a ready machine from a catalog record. Future WebSocket channels require an authorized short-lived subscription, server revalidation and explicit revocation.

## Local machine practice

`GET machines/catalog` returns an ordered array of 15 machines with `id`, `name`, `level`, `topic`, `brief` and `objectives`. Each objective is a `[title, hint]` pair. Index from one when matching credit. Public data excludes record references, guest files, flags and user activity. A catalog entry does not imply permission to start it.

The five other machine routes require `machines.use`. Start accepts `{"machine":"atlas","accept_policy":true}` with any current catalog ID. Unknown IDs produce 422. Only one assignment per account may be active. The response contains its ID, machine and UTC expiry. A start reserves 20 minutes. The browser displays Running only after receiving a real guest prompt. Boot can repeat within the same assignment. It returns a private gzip-compressed newc archive and never takes commands, URLs or guest paths.

Submit `{"flag":"…"}` with 1–100 characters. Comparison trims surrounding whitespace and remains case-sensitive. Incorrect values return `objective: null` and `newly_solved: false`. A correct submission identifies an objective from 1 through that machine's challenge count (two to four). Credit is granted once per account, machine and objective, including across restarts. Both `machines.solves` and `progress.machine_solves` include only the machine slug, objective number and first credit timestamp, oldest first. No lesson XP is added.

Both state and progress return `labs` with `total_flags` (50), `total_machines` (15), `completed_machines` and `activity`. A machine is complete when the learner has credit for every challenge. Activity is scoped to the session owner and ordered by `updated_at` descending. Each row contains `machine`, `starts`, `submissions` and `updated_at`. A start counts when an assignment is issued. Every graded submission counts, including misses and repeats. Denied requests and reboots do not count. Counters begin at revision 0006. Existing credit still counts toward completion even without an activity row.

Missing and foreign assignments return 404. Expiry and concurrent start conflicts return 409. Disabled deployments reject start, boot and grade with 403. Stop remains available for an active assignment. Limits per user are 12 start attempts in five minutes, 12 boots per minute and 20 submissions per minute. Treat boot responses as private and never log flag bodies.

## Firebase Authentication

Set `AUTH_PROVIDER=firebase` and `FIREBASE_API_KEY` on the API. The browser keeps using the same JSON endpoints and HTTP-only cookie. The person response includes a boolean `firebase`. Firebase sign-in and registration check the UID and email with the provider. A first sign-in creates a student profile only when the email is unused. Existing local users retain their records and cannot sign in under Firebase by matching their email.

Firebase hosts verification and reset links. Use `POST auth/forgot` with the email and `POST auth/resend` with the current password. After verification, sign in again to refresh the account. Local token endpoints reject Firebase requests. Deletion requires fresh password or Google authentication for the same UID. Provider failures return 503, invalid credentials return 401, and provider throttling returns 429. Firebase sessions last one hour.

### Google sign-in

`GET auth/google/config` returns the public Firebase Web SDK configuration or null when unavailable. `POST auth/google` accepts only the Firebase ID token in `id_token`. The API validates it through Firebase account lookup, checks project, Google sign-in provider, verified email and recent authentication, then returns the normal person and session cookie. No client-provided profile or role is accepted. A first sign-in creates a student profile. `DELETE users/me` accepts a fresh Google proof in the same shape or the existing password body. A previously used proof returns 401.
