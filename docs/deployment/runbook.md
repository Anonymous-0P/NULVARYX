# Operator runbook

## Environments

Use a private development machine. The supplied defaults bind the native app, API and database to loopback. The browser origin is exactly `http://localhost:3000`. The API trusts no forwarded identity. A direct browser visit to 127.0.0.1 uses a different origin and cookie jar.

| Variable | Use |
| --- | --- |
| DATABASE_URL | Required SQLAlchemy URL with the postgresql+psycopg driver. Never prefix with NEXT_PUBLIC. |
| TEST_DATABASE_URL | Dedicated loopback DB ending in /nulvaryx_test. Pytest creates and drops one random schema there. |
| PUBLIC_ORIGIN | Exact browser scheme, host and optional port without trailing slash. Required on writes. |
| APP_ENV | development, testing or production. Production rejects non-HTTPS origins and missing authenticated mail configuration. |
| API_INTERNAL_URL | Next server rewrite target at build time. Defaults to http://127.0.0.1:8000. Keep it fixed to the operator-controlled API. |
| MAILBOX_DIR | Private local development spool. Defaults to .local/mail. |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM | Fixed SMTP server, STARTTLS port (587 by default), credentials and sender. Restart after a change. SMTP delivery needs an independent integration test. |
| LOCAL_MACHINES | Enables browser VM exercises by default in development and testing. Set false and restart the API to deny launch, boot and grading. Production always denies those operations. |

## Manual startup

The native dev launcher supports Windows PowerShell 5.1 and PowerShell 7. Run `.\scripts\dev.ps1` without a trailing backslash. PostgreSQL, FastAPI and Next run directly on the machine. CI starts the runner's native PostgreSQL service.

Use Node 24, Python 3.14 and PostgreSQL 17. Create a non-superuser owner, a database named nulvaryx and a separate nulvaryx_test. Allow the owner to create objects only in those databases. For a native Windows test cluster use `scripts/postgres.ps1` after installing Python dependencies and let that script create the environment. With your own database, copy .env.example to .env and set DATABASE_URL. Commands below use PowerShell from the root.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r apps/api/requirements.txt -r tests/requirements.txt
npm ci
$env:PYTHONPATH = "apps/api"
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\alembic.exe check
.venv\Scripts\python.exe -m nx.cli review
.venv\Scripts\python.exe -m nx.cli publish
.venv\Scripts\python.exe -m uvicorn nx.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Run `npm run dev` in a second terminal. Alternatively use `npm run build` and `npm start`. Linux uses the same Python commands with `.venv/bin` and `export PYTHONPATH=apps/api`. Visit the web app and confirm [health](http://localhost:3000/api/v1/health), [OpenAPI](http://localhost:3000/api/v1/openapi.json) and [the catalog](http://localhost:3000/academy). A working login requires both the API and the web origin.

## Interface smoke checks

Open `/` with a fresh cookie jar. Confirm the light theme, locally served `/earth.svg` and three paths. Activate a globe marker, dismiss with Escape and use the header search or Ctrl/Cmd+K. Switch to dark mode, reload and check that the preference persists. On a narrow screen, verify that the menu includes Academy, Learning paths and Labs. On `/labs`, filter by a skill, expand the matching row with Enter, then clear filters. The theme cookie `nx_theme` only controls appearance. No API credentials are needed for these checks.

## Study planner, reports and audit search

1. Verify a backup and restore as described under maintenance. Apply `alembic upgrade head`, check for revision 0010 with `alembic current`, run `alembic check` and publish the catalog on new installations. Restart the API and rebuild Next with its intended upstream. The OpenAPI snapshot includes `study-plan`, `progress/checks`, `users/me/export` and `admin/audit/search`.
2. With an isolated student, open `/planner`, schedule a lesson, change the date and reload. Check the dashboard's earliest unfinished target and the JSON download in settings. Verify the calendar file contains upcoming unfinished lessons only. The planner uses Monday–Sunday UTC weeks and catalog durations. Reminders stay inside the app. Removing a date leaves progress untouched.
3. Miss a knowledge check, open `/report`, retry from the review queue and verify a pass. Confirm that credit appears once, the suggestion clears, and the planned item shows as completed. Inspect print preview. Store downloads and printouts privately. Account deletion cannot revoke local copies or imported events.
4. In a disposable verified operator session, apply audit filters and export a page. Confirm a student cannot retrieve these events. Protect operator exports and keep filter bodies out of logs. Use `npm run test:e2e -- planner.spec.ts report.spec.ts audit.spec.ts` with the isolated local-provider setup below. The audit test temporarily promotes its own account.
5. A downgrade to 0007 stops if any planned lessons exist. Preserve those records and use a compatible release or tested recovery procedure. Never clear plans to bypass the guard.

## Personal workspace verification

1. Use the isolated local-provider setup below for `npm run test:e2e -- workspace.spec.ts`. Verify anonymous reads of `users/me/workspace`, `notifications`, `progress/activity` and `progress/skills` return 401. Check the generated HTTP contract against the running service.
2. Open **Customize** in two tabs, change the order in one and save. A different save in the other tab must report a conflict. Choose **Load latest layout** and reapply changes. Confirm month view, agenda filters and the keyboard date editor work after reload.
3. Plan a lesson for today. Archive, restore, read and hide its reminder. Moving the date creates another event. Pass the lesson once and verify the completion, badge, calendar and skill detail. Repeating the check should leave XP unchanged. The bell refreshes on active queries roughly every minute. No mail job or background service is needed.
4. Verify another student cannot read these records or act on the first student's event ID. Check the export in Settings. Deleting a disposable student must remove the associated layout and notice records. Preserve any operator downloads privately.
5. Revisions 0009 and 0010 stop a downgrade that would drop notification or layout records. Keep the schema and use a compatible application build. Never truncate preference tables to force rollback. The new projections need no backfill or catalog rewrite.

## Browser machines

1. Apply migrations and publish the catalog. Revision 0004 creates the original machine tables. Revision 0006 allows up to four objectives per machine and adds activity counters. Publication grants `machines.use` to students. Keep `content/labs/cases.json` private and restart the API after changing it. Check `alembic current`, all six machine paths in OpenAPI and `GET /api/v1/machines/catalog` for 15 machines and 50 objectives. Only the catalog is public.
2. `npm run dev` and `npm run build` prepare the browser runtime. Run `node scripts/prepare-machines.mjs --check` from the root for a strict check. Initial setup needs access to npm, raw.githubusercontent.com and i.copy.sh. The preparation script caches the pinned SeaBIOS, Buildroot Linux and v86 artifacts under ignored `apps/web/public/machine-runtime`. Keep that directory free of account data. Review provenance and hashes before any upgrade. Do not bypass a failed digest check.
3. Open `/labs` at the trusted localhost origin. Accept the policy and start Atlas. Confirm the console reaches the Linux prompt. Run `cat README` and `cat /proc/net/dev` in the guest. Expect only loopback. Submit a flag from the guest, reload, confirm credit, stop and repeat on Relay. A reboot discards changes and preserves the remaining time. A new run has fresh data. Never collect terminal output, boot media, flags or cookies in support logs.
4. Each account has one active server assignment for 20 minutes. Closing a tab releases local VM memory. Reopening starts a fresh VM from the same assignment until it expires. Stop deletes the active seed. The API rejects expired work immediately and the next launch replaces stale data. Run `python -m nx.cli prune` periodically for unused expired rows. Solved objectives and aggregate activity persist until account deletion. Check the In progress and Complete filters, capture history, dashboard and private export after restarting a machine.
5. For an incident set `LOCAL_MACHINES=false` and restart the API. Clients check assignments every 15 seconds while running and dispose of the worker on loss of access. Close the tab to stop local execution immediately. The operator cannot recall bytes already delivered to a learner. Before restoring access, wait for outstanding sessions to expire and prune. Leave hosted execution disabled.

For browser verification use a disposable local database schema, `AUTH_PROVIDER=local`, no SMTP server and a private `MAILBOX_DIR`. When another preview occupies the default ports, use the same alternate localhost port in `PUBLIC_ORIGIN` and `E2E_PORT`, set `API_INTERNAL_URL` to your separate loopback API before building and start Next on that port. Use the same database settings and mailbox for the operator CLI and tests. Run `npm run test:e2e -- machines.spec.ts lab-cases.spec.ts` to boot all machines and submit all 50 flags through the UI. Keep any local test artifacts private. Rebuild with the regular API target after testing.

Revision 0006 preserves existing credits. It starts counters from the first operation after upgrade. A downgrade refuses to discard activity or credit for objectives above two. Use a compatible application version and a tested backup for recovery. Do not delete learner history to force a downgrade.

## Maintenance and recovery

- With PYTHONPATH set, run `python -m nx.cli prune` from the project environment periodically to remove expired token digests, sessions and rate counters. This is an explicit maintenance command. There is no resident scheduler. Manage private mail files separately and remove expired test messages. Do not log the reset or verification links.
- Use the CLI promote and demote actions only after independent identity verification. A new login is required after a role change. The inbox accepts unauthenticated user input. Treat all contents as untrusted.
- Before a migration, back up and rehearse restoring into an isolated target. The test suite downgrades and reapplies migrations in a disposable schema. Downgrades can discard data. Roll back deployed versions using a compatible application and verified restore.
- On the workspace-managed Windows cluster only, stop writers and run `.\scripts\cold-backup.ps1 -CheckRestore`. This **briefly stops the database**, archives its files under .local/backups, starts it again, unzips a second copy and starts that copy on 127.0.0.1:55433. It compares all public application tables in memory, stops the restored instance and removes the temporary extraction. The archive contains sensitive database data. Encrypt it and store it separately. Keep role credentials in a separate secure location. This rehearsal assumes a small single-host database, no custom tablespaces or external WAL and no concurrent changes.
- For manual recovery of that local archive, extract it to a new empty directory, keep the original untouched and use the same PostgreSQL 17 binaries with `pg_ctl -D RESTORE_DIR -o "-p 55433 -h 127.0.0.1" -l RESTORE_LOG -w start`. Verify revision, rows and test login. Revoke restored sessions and tokens before accepting traffic. Switch DATABASE_URL to the verified copy and restart the API. Keep the original for rollback. Never extract on top of an active data directory.
- For hosted deployments use managed encrypted backups with point-in-time recovery, retention and deletion controls, or matching PostgreSQL tools. For a logical copy, configure private connection profiles and use `pg_dump --format=custom --file=academy.dump --dbname=nulvaryx`. Restore into a new empty database using `pg_restore --exit-on-error --no-owner --dbname=nulvaryx_restore academy.dump`. Validate grants, revisions, counts and application behavior before cutover. These hosted procedures have not been exercised here.

## Hosted deployment gates

This repository is a local development pilot. Do not publish the development stack or redistribute guest binaries without review.

1. Put the web service behind a managed TLS reverse proxy. Preserve the public Origin, enforce an explicit Host list, strict transport security, request-size limits, timeouts and a separate per-client rate policy. Internal PostgreSQL and FastAPI ports must stay private. The current peer limiter sees the Next proxy address and is shared across proxied clients.
2. Use a secret manager. Rotate credentials before deployment. Split schema owner, publisher, runtime DML and audit reader permissions. Remove operator CLI access from application instances. Require stronger authentication and independent approval for privileged actions. Test email delivery and recovery under failure.
3. Pin and review image digests and licenses. Build the web service against a fixed internal URL. Run migrations as a single controlled job, publish approved content, verify readiness and gradually shift traffic. Back up before irreversible schema changes.
4. Require a monitoring plan for failed logins, 429 responses, API errors and latency, DB pool pressure, mail failures, audit anomalies and backup age. Do not record sensitive request bodies, tokens, notes or admin queries. Automated monitoring, delivery retries, active alerting and hosted retention enforcement are outstanding.
5. Complete manual accessibility review, independent security testing, restore and rollback drills and a reviewed privacy/terms/retention policy. Confirm locale, timezone, study records, operator recovery and incident ownership.
6. Keep hosted labs and institutional access disabled until dedicated isolation acceptance. Do not add a host shell, hypervisor secrets, public guest interfaces or unreviewed execution tools to the application.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Public UI loads but lessons fail | Check /api/v1/health through the web origin. Inspect the API log, DB URL, port and `alembic current`. Run the publisher if the catalog is empty. |
| A form returns 403 | Use the configured PUBLIC_ORIGIN, ensure the proxy forwards Origin and confirm the signed-in role. |
| No mail in an external mailbox | Local mode writes files. Inspect .local/mail. Links expire in 30 minutes and a newer request replaces the previous one. |
| 429 on repeated login | Wait for the indicated Retry-After interval. A shared local proxy has an aggregate limit. |
| An old account cannot enter the admin area | Verify its email, grant the role through the CLI, then sign in again. |
| Schema differs from the models | Run migrations from the repository root with the same environment as the API. Check `alembic check`. Avoid creating tables at application startup. |
| Machine fails to boot | Check the local switch, signed-in student role, runtime preparation and browser WebAssembly support. Reboot after correcting a missing file. Keep the worker CSP intact. |

## Firebase email and password

1. In [Firebase Authentication](https://console.firebase.google.com/project/nulvaryx-c07fb/authentication/providers), enable Email/Password. Review the hosted verification and reset templates and set a password policy consistent with the 12-character registration minimum.
2. Put `AUTH_PROVIDER=firebase` and the web app key as `FIREBASE_API_KEY` in the private root .env or the API environment. Keep the same Firebase project for the lifetime of this database. Never log provider URLs, request bodies or responses. Allow HTTPS to identitytoolkit.googleapis.com. The [Firebase REST API](https://firebase.google.com/docs/reference/rest/auth) handles identity. Email and password use the REST API. Google uses the browser SDK without Analytics.
3. Stop the previous development stack in its terminal. From the repository root run `.\scripts\dev.ps1` to apply all migrations and reload settings. Verify the live OpenAPI Person schema includes firebase. Check login, hosted mail links, settings, revocation and deletion using an approved test identity.
4. Local profiles stay separate. Resolve conflicting emails through a reviewed migration before switching existing users. For offline fixtures, use `AUTH_PROVIDER=local` explicitly and restart. Never run the account-creating browser suite against a real Firebase project. Keep migration 0005 on rollback if Firebase accounts exist.
5. App suspensions and device revocation take effect locally. A provider password change revokes old app sessions on the next successful login. External disablement or deletion alone may leave an app session usable for up to one hour. Suspend in the app as well for immediate response. If remote deletion succeeds and the database commit fails, suspend the remaining profile and reconcile before permitting reuse.

## Academy checks

Run `python -m nx.cli review` in the API environment. The check reads the two private source files, validates structure, plain text, HTTPS references, distinct IDs and path membership, and matches each game's lesson version and heading. It prints counts on success without writing database rows. Inspect failures privately. Human review still covers originality, sources, accuracy, accessibility and grading. The publisher repeats validation and checks immutable revisions and existing assessments in a transaction.

Keep the two course files, API and browser build together. After a backup and restore check, publish the reviewed catalog locally using `python -m nx.cli publish` and restart the API to refresh the game cache. At `/learn/dns`, confirm a 60-second TTL produces a cache hit after 30 seconds and a new lookup at 60 seconds. Confirm a saved trace resumes and both DNS games still load. The previous API understands only TCP states. Preserve newer JSON records and use a compatible application build for recovery.

In **Administration → Lesson history**, search for DNS. An upgraded installation has versions 1 and 2 with a changed visual field. A new installation can start at 2. Confirm only stored revision metadata appears in the export. History is read-only and cannot publish or restore content. Run `npm run test:e2e -- dns.spec.ts audit.spec.ts` on isolated local identity fixtures.

Before enabling concept games, back up the local cluster and verify a restore. Apply `alembic upgrade head` with `PYTHONPATH=apps/api`, check that revision 0007 or later is applied and run `python -m nx.cli publish`. Keep both course JSON files on the API host and restart the API after changes. The publisher checks the game sets against the lesson revisions. Rebuild the web app with the intended API origin. A downgrade of 0007 refuses to drop earned stars. Use a compatible version and tested backup for recovery.

On an isolated test schema, open `/learn/first-byte#games` and retry a missed match. Confirm that a guest cannot save credit. Sign in, solve the game twice, reload and confirm a single star in the lesson and dashboard. Use **Continue games** to reach the unfinished section. Confirm that all 11 lessons have boards and that 23 stars are available. Passing the separate knowledge check should still award 100 XP once.

The native CI job scans the root npm lockfile and the Python requirements with Trivy and fails on fixable HIGH or CRITICAL vulnerabilities. npm audit and pip-audit also run. For a failed scan, inspect the target, installed version and fixed version in the Actions log. If container deployment resumes, scan each built image before release to cover base-image packages as well.

## Google sign-in

Enable [Google in Firebase Authentication](https://console.firebase.google.com/project/nulvaryx-c07fb/authentication/providers) for nulvaryx-c07fb and authorize the frontend hostname. The local app uses localhost. Set `FIREBASE_WEB_API_KEY` to this project's public web app key alongside the server settings above. The API exposes this field to the browser. Never use a server credential or service account key there. The popup uses the [Firebase Google provider](https://firebase.google.com/docs/auth/web/google-signin) and in-memory persistence. Restart the API after configuration changes.

Verify that Continue with Google appears on both login and registration. Check that cancellation leaves an anonymous browser signed out. With an approved account, verify onboarding, subsequent login and device revocation. Account deletion requires a separate confirmation using the same identity. Clear the public web key and restart the API to turn off new Google exchanges.
