# Operator runbook

## Environments

Use a private development machine. The supplied defaults bind the native app, API and database to loopback. The browser origin is exactly `http://localhost:3000`. The API trusts no forwarded identity. A direct browser visit to 127.0.0.1 uses a different origin and cookie jar.

| Variable | Use |
| --- | --- |
| DATABASE_URL | Required SQLAlchemy URL with the postgresql+psycopg driver. Never prefix with NEXT_PUBLIC. |
| TEST_DATABASE_URL | Dedicated loopback DB ending in /nulvaryx_test. Pytest creates and drops one random schema there. |
| PUBLIC_ORIGIN | Exact browser scheme, host and optional port without trailing slash. Required on writes. |
| APP_ENV | development, testing or production. Production rejects non-HTTPS origins and missing authenticated mail configuration. |
| API_INTERNAL_URL | Next server rewrite target at build time. Defaults to http://127.0.0.1:8000 and uses http://api:8000 in Compose. Keep it fixed to the operator-controlled API. |
| MAILBOX_DIR | Private development spool. Defaults to .local/mail. Compose uses /app/mail. |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM | Fixed SMTP server, STARTTLS port (587 by default), credentials and sender. Restart after a change. SMTP delivery needs an independent integration test. |
| POSTGRES_PASSWORD, ACADEMY_PASSWORD | Generated Compose credentials in .local/compose.env. The database initializer creates a separate non-superuser application owner. Never share this file. |

## Manual startup

Use Node 24, Python 3.14 and PostgreSQL 17. Create a non-superuser owner, a database named nulvaryx and a separate nulvaryx_test. Allow the owner to create objects only in those databases. For a native Windows test cluster use `scripts/postgres.ps1` after installing Python dependencies and let that script create the environment. With your own database, copy .env.example to .env and set DATABASE_URL. Commands below use PowerShell from the root.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r apps/api/requirements.txt -r tests/requirements.txt
npm ci
$env:PYTHONPATH = "apps/api"
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\alembic.exe check
.venv\Scripts\python.exe -m nx.cli publish
.venv\Scripts\python.exe -m uvicorn nx.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Run `npm run dev` in a second terminal. Alternatively use `npm run build` and `npm start`. Linux uses the same Python commands with `.venv/bin` and `export PYTHONPATH=apps/api`. Visit the web app and confirm [health](http://localhost:3000/api/v1/health), [OpenAPI](http://localhost:3000/api/v1/openapi.json) and [the catalog](http://localhost:3000/academy). A working login requires both the API and the web origin.

## Maintenance and recovery

- With PYTHONPATH set, run `python -m nx.cli prune` from the project environment periodically to remove expired token digests, sessions and rate counters. This is an explicit maintenance command. There is no resident scheduler. Manage private mail files separately and remove expired test messages. Do not log the reset or verification links.
- Use the CLI promote and demote actions only after independent identity verification. A new login is required after a role change. The inbox accepts unauthenticated user input. Treat all contents as untrusted.
- Before a migration, back up and rehearse restoring into an isolated target. The test suite downgrades and reapplies migrations in a disposable schema. Downgrades can discard data. Roll back deployed versions using a compatible application and verified restore.
- On the workspace-managed Windows cluster only, stop writers and run `.\scripts\cold-backup.ps1 -CheckRestore`. This **briefly stops the database**, archives its files under .local/backups, starts it again, unzips a second copy and starts that copy on 127.0.0.1:55433. It compares all public application tables in memory, stops the restored instance and removes the temporary extraction. The archive contains sensitive database data. Encrypt it and store it separately. Keep role credentials in a separate secure location. This rehearsal assumes a small single-host database, no custom tablespaces or external WAL and no concurrent changes.
- For manual recovery of that local archive, extract it to a new empty directory, keep the original untouched and use the same PostgreSQL 17 binaries with `pg_ctl -D RESTORE_DIR -o "-p 55433 -h 127.0.0.1" -l RESTORE_LOG -w start`. Verify revision, rows and test login. Revoke restored sessions and tokens before accepting traffic. Switch DATABASE_URL to the verified copy and restart the API. Keep the original for rollback. Never extract on top of an active data directory.
- For hosted deployments use managed encrypted backups with point-in-time recovery, retention and deletion controls, or matching PostgreSQL tools. For a logical copy, configure private connection profiles and use `pg_dump --format=custom --file=academy.dump --dbname=nulvaryx`. Restore into a new empty database using `pg_restore --exit-on-error --no-owner --dbname=nulvaryx_restore academy.dump`. Validate grants, revisions, counts and application behavior before cutover. These hosted procedures have not been exercised here.

## Hosted deployment gates

This repository is a local development pilot. The Compose file runs the application with development settings. Do not publish that stack directly.

1. Put the web service behind a managed TLS reverse proxy. Preserve the public Origin, enforce an explicit Host list, strict transport security, request-size limits, timeouts and a separate per-client rate policy. Internal PostgreSQL and FastAPI ports must stay private. The current peer limiter sees the Next proxy address and is shared across proxied clients.
2. Use a secret manager. Rotate credentials before deployment. Split schema owner, publisher, runtime DML and audit reader permissions. Remove operator CLI access from application instances. Require stronger authentication and independent approval for privileged actions. Test email delivery and recovery under failure.
3. Pin and review image digests and licenses. Build the web service against a fixed internal URL. Run migrations as a single controlled job, publish approved content, verify readiness and gradually shift traffic. Back up before irreversible schema changes.
4. Require a monitoring plan for failed logins, 429 responses, API errors and latency, DB pool pressure, mail failures, audit anomalies and backup age. Do not record sensitive request bodies, tokens, notes or admin queries. Automated monitoring, delivery retries, active alerting and hosted retention enforcement are outstanding.
5. Complete manual accessibility review, independent security testing, restore and rollback drills and a reviewed privacy/terms/retention policy. Confirm locale, timezone, study records, operator recovery and incident ownership.
6. Keep lab and institutional routes absent until their dedicated isolation acceptance. Do not add a Docker socket, host shell, hypervisor secrets, public guest interfaces or unreviewed execution tools to this stack.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Public UI loads but lessons fail | Check /api/v1/health through the web origin. Inspect the API log, DB URL, port and `alembic current`. Run the publisher if the catalog is empty. |
| A form returns 403 | Use the configured PUBLIC_ORIGIN, ensure the proxy forwards Origin and confirm the signed-in role. |
| No mail in an external mailbox | Local mode writes files. Inspect .local/mail or the private Compose mail volume. Links expire in 30 minutes and a newer request replaces the previous one. |
| 429 on repeated login | Wait for the indicated Retry-After interval. A shared local proxy has an aggregate limit. |
| An old account cannot enter the admin area | Verify its email, grant the role through the CLI, then sign in again. |
| Schema differs from the models | Run migrations from the repository root with the same environment as the API. Check `alembic check`. Avoid creating tables at application startup. |
| Labs, competition or AI missing | No provider is configured or accepted. The Academy is independent of these services. |
