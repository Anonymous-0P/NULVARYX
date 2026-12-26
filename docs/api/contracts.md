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
| GET progress | Current path, saved records, completion evidence, recent activity | Session owner |
| PUT lessons/{id}/state | Optional note, bookmark, playback position and validated simulation inputs → persisted state | Session owner |
| POST quizzes/{id}/attempts | Question and option IDs → pass status, per-question feedback and progress | Session owner |
| GET admin/overview, users, audit | Counts, searchable paginated accounts, events | Platform permission |
| PATCH admin/users/{id} | Access status → revoked sessions, audit entry | Platform permission |
| POST contact | Category, reply address and message → local inbox reference | Public, throttled |
| GET admin/inbox, DELETE admin/inbox/{id} | Review and remove requests. Both operations produce audit entries. | Platform permission |

See the [exported OpenAPI schema](openapi.json) and [local live definition](http://localhost:3000/api/v1/openapi.json). The API groups use an exact request origin and JSON, including an empty object for bodyless writes. Keep the body at or below 65,536 bytes and provide Content-Length. Registration and contact creation return 201. Other successful operations return 200. Anonymous session lookup returns null. Error bodies contain a generic detail string. Malformed or oversize requests can produce 400, 413 or 415. Limit errors provide Retry-After in seconds.

Admin account and inbox pages contain up to 10 records. Audit pages contain up to 20. Use a one-based page query parameter and an optional account search term q of up to 80 characters. The server requires a verified, active user with platform.manage. Admin routes protect other platform administrators. The current catalog fits in one response. All student resources use the current session principal. The service accepts no client-provided completion or XP values.

Notes are plain text up to 5,000 characters. Empty text removes a note. A missing field leaves its value alone. A lesson visit can save an empty object. The TCP model persists steps 0 to 3 and a pair of allowed starting values. A quiz request maps every question ID to exactly one option ID. Answers from another question or lesson are rejected. The response returns earned points and hints for missed items.

Later groups require a specific permission model, migrations, schemas and integration tests before routing. Never advertise a ready machine from a catalog record. Future WebSocket channels require an authorized short-lived subscription, server revalidation and explicit revocation.
