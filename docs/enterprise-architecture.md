# Enterprise architecture

Keep the [native stack](architecture/overview.md) on loopback. Next serves a single origin and uses React Query for transient account-scoped data. FastAPI owns permissions, calculations and transactions. PostgreSQL stores learning evidence and preferences. Alembic is the only schema writer.

## Learning workspace

The browser requests only the current user's records. Query keys include the authenticated ID. Logout, login and account deletion clear private caches. Learning writes invalidate progress queries. The dashboard editor uses a separate revisioned resource to prevent a stale tab from silently replacing a newer layout. Recommendations use existing published lessons, and reports keep XP, practice and personal goals distinct. Private, derived views have no public profile, badge-claim or sharing endpoint.

## Academy catalog

The local catalog stays under operator control. The source validator checks structured input before any writes. The publisher stores lesson revisions in PostgreSQL. The administration API compares field names across those revisions without sending lesson bodies or assessment material. The DNS and TCP models both use the existing lesson state API and have no network input.

## Boundaries for future work

| Boundary | Design constraint |
| --- | --- |
| Content | Keep private answers on the API host. Review structured drafts before publication. Never run authored code. |
| Organizations | Require tenant membership on all joins, scoped foreign keys and forced row policies. Test with a restricted runtime principal including exports and background tasks. |
| Delivery | Use durable, deduplicated jobs and retry limits when external notifications are enabled. Honor consent, timezone and quiet hours. Keep secrets out of payloads and logs. |
| Labs | Browser guests remain local. Any future worker fleet must be isolated from the application and database, with quotas, cleanup and emergency stop. |
| Mentor | Restrict retrieval to reviewed material. Exclude credentials, private grades, notes and other learners' data. |
| Payments and identity | Bind provider identities and callbacks to explicit organizations and configurations. External operations require separately verified integrations. |

Use [HTTP contracts](api/contracts.md), [schema](architecture/schema.md) and [operator procedures](deployment/runbook.md) for implementation details. Keep features disabled until their actual dependencies are met.
