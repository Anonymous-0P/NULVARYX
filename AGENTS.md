# Working conventions

- Read PROJECT_STATUS.md, docs/plan.md and docs/security/threat-model.md before changing scope. Preserve user work. Update the status, API contract and relevant runbooks with changes.
- Use strict TypeScript, Next App Router, accessible reusable UI, CSS variables and responsive light and dark layouts. Python uses FastAPI, Pydantic and SQLAlchemy. Use Alembic for every schema change.
- Keep assessment keys, tokens, private data, mail and credentials outside client bundles and logs. Scope records to the authenticated user. Enforce permissions in the API, use transactions and include denial tests.
- Publish only reviewed original lessons with goals, practice, grading and references. Keep educational models explicitly labeled. Do not simulate live connectivity or execute student input on app hosts.
- Verify formatting, lint, type checks, migrations, Python tests, build and browser tests. Log exact outcomes and untested surfaces. Keep work local until deployment and isolation gates pass.
