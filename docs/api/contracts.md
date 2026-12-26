# HTTP contract

Base path `/api/v1`. JSON bodies, opaque HTTP-only session cookie, exact browser Origin and `X-Nulvaryx: 1` on all unsafe methods. No bearer tokens in local storage. Private responses are uncacheable. Anonymous access is explicit. The generated OpenAPI schemas are the field-level reference. Errors use a detail field, HTTP 401 for sign-in, 403 for policy, 404 for absent resources, 409 for conflicts, 422 for invalid input and 429 for throttling.

| Route family | Contract | Access |
| --- | --- | --- |
| GET health | Database readiness | Public |
| POST auth/register, login | Email, password, name on registration → new session | Public |
| POST auth/forgot, reset, verify | Email or one-use token plus replacement password when needed | Public |
| GET users/me | Current account and path or JSON null for an anonymous visitor | Optional session |
| GET auth/sessions, DELETE auth/sessions/{id}, POST auth/logout, auth/resend | Devices, revocation and verification. Logout is idempotent. | Session owner |
| POST learning-paths/recommend, learning-paths/placement | Profile inputs return a recommendation. Three placement answers return a score. | Public recommendation, signed-in placement |
| PUT users/me/profile | Validated experience, preferences and selected path → new active enrollment | Session owner |
| DELETE users/me | Password-confirmed account deletion | Session owner |
| GET learning-paths, courses, modules, lessons, visualizations | Ordered published projections without assessment keys | Public |
| GET progress | Current path, saved records, completion evidence, recent activity and machine_solves | Session owner |
| GET machines | Enabled state, server clock, session duration, current assignment or null, solved objectives | Student permission |
| POST machines/start | Machine slug and policy acceptance → new assignment | Student permission |
| POST machines/{run_id}/boot | Empty JSON object → private Linux initramfs, application/octet-stream | Student and owner |
| POST machines/{run_id}/flags | A single flag → matched objective or null and newly_solved | Student and owner |
| DELETE machines/{run_id} | Empty JSON object → terminate assignment and invalidate its flags | Student and owner |
| PUT lessons/{id}/state | Optional note, bookmark, playback position and validated simulation inputs → persisted state | Session owner |
| POST quizzes/{id}/attempts | Question and option IDs → pass status, per-question feedback and progress | Session owner |
| GET admin/overview, users, audit | Counts, searchable paginated accounts, events | Platform permission |
| PATCH admin/users/{id} | Access status → revoked sessions, audit entry | Platform permission |
| POST contact | Category, reply address and message → local inbox reference | Public, throttled |
| GET admin/inbox, DELETE admin/inbox/{id} | Review and remove requests. Both operations produce audit entries. | Platform permission |

See the [exported OpenAPI schema](openapi.json) and [local live definition](http://localhost:3000/api/v1/openapi.json). The API groups use an exact request origin and JSON, including an empty object for bodyless writes. Keep the body at or below 65,536 bytes and provide Content-Length. Registration, machine start and contact creation return 201. Other successful operations return 200. Anonymous session lookup returns null. Error bodies contain a generic detail string. Malformed or oversize requests can produce 400, 413 or 415. Limit errors provide Retry-After in seconds.

Admin account and inbox pages contain up to 10 records. Audit pages contain up to 20. Use a one-based page query parameter and an optional account search term q of up to 80 characters. The server requires a verified, active user with platform.manage. Admin routes protect other platform administrators. The current catalog fits in one response. All student resources use the current session principal. The service accepts no client-provided completion or XP values.

Notes are plain text up to 5,000 characters. Empty text removes a note. A missing field leaves its value alone. A lesson visit can save an empty object. The TCP model persists steps 0 to 3 and a pair of allowed starting values. A quiz request maps every question ID to exactly one option ID. Answers from another question or lesson are rejected. The response returns earned points and hints for missed items.

Later groups require a specific permission model, migrations, schemas and integration tests before routing. Never advertise a ready machine from a catalog record. Future WebSocket channels require an authorized short-lived subscription, server revalidation and explicit revocation.

## Local machine practice

All five routes require the current principal to hold `machines.use`. Start accepts `{"machine":"atlas","accept_policy":true}` or the same request for `relay`. Only one assignment per account may be active. The response contains its ID, machine and UTC expiry. A start reserves 20 minutes. The browser displays Running only after receiving a real guest prompt. Boot can repeat within the same assignment. It returns a private gzip-compressed newc archive and never takes commands, URLs or guest paths.

Submit `{"flag":"…"}` with 1–100 characters. Comparison trims surrounding whitespace and remains case-sensitive. Incorrect values return `objective: null` and `newly_solved: false`. A correct submission identifies objective 1 or 2 and grants credit once per account, machine and objective, including across restarts. Both `machines.solves` and `progress.machine_solves` include only the machine slug, objective number and first credit timestamp. No lesson XP is added.

Missing and foreign assignments return 404. Expiry and concurrent start conflicts return 409. Disabled deployments reject start, boot and grade with 403. Stop remains available for an active assignment. Limits per user are 12 start attempts in five minutes, 12 boots per minute and 20 submissions per minute. Treat boot responses as private and never log flag bodies.

## Firebase Authentication

Set `AUTH_PROVIDER=firebase` and `FIREBASE_API_KEY` on the API. The browser keeps using the same JSON endpoints and HTTP-only cookie. The person response includes a boolean `firebase`. Firebase sign-in and registration check the UID and email with the provider. A first sign-in creates a student profile only when the email is unused. Existing local users retain their records and cannot sign in under Firebase by matching their email.

Firebase hosts verification and reset links. Use `POST auth/forgot` with the email and `POST auth/resend` with the current password. After verification, sign in again to refresh the account. Local token endpoints reject Firebase requests. Deletion requires fresh password or Google authentication for the same UID. Provider failures return 503, invalid credentials return 401, and provider throttling returns 429. Firebase sessions last one hour.

### Google sign-in

`GET auth/google/config` returns the public Firebase Web SDK configuration or null when unavailable. `POST auth/google` accepts only the Firebase ID token in `id_token`. The API validates it through Firebase account lookup, checks project, Google sign-in provider, verified email and recent authentication, then returns the normal person and session cookie. No client-provided profile or role is accepted. A first sign-in creates a student profile. `DELETE users/me` accepts a fresh Google proof in the same shape or the existing password body. A previously used proof returns 401.
