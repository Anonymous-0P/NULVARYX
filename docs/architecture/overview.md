# NULVARYX architecture

D:\NULVARYX was an empty directory with no existing dependency manifests or history. The repository root is the monorepo. Node 24, npm, Python 3.14, Git and Edge are available on the development machine. Docker and PostgreSQL were absent from PATH at intake.

## First release boundary

```mermaid
flowchart LR
  B[Browser] -->|one origin| W[Next.js App Router]
  W -->|/api/v1| A[FastAPI]
  A -->|SQLAlchemy 2| D[(PostgreSQL)]
  A -->|local development only| M[Private mail spool]
  S[Migration + publisher CLI] --> D
  C[Reviewed course files] --> S
```

* Keep identity, catalog, assessment and administration modules together. The API authenticates every private request, resolves permissions and computes progress. Never treat a Next route, a button or a client cache as an authorization boundary.
* Use same-origin browser requests and a server-only upstream. Browser queries can refresh after mutations. Do not persist authentication state in web storage. Serve fonts locally. Use dynamic rendering for script nonces.
* Ship the simulation as a pure state machine with a React renderer. It has no sockets or address input. Course data includes only published material. Assessment keys stay in the API database and private source tree, outside the web build context.
* Use durable PostgreSQL for local and hosted use. Migrate explicitly. Run publishing as a separate, repeatable transaction. Keep all execution and storage local by default. Use an optional SMTP transport for email. A private local mailbox avoids third-party credentials.
* Defer caches and job brokers until there is an asynchronous workload. Keep inactive products out of executable code and explain availability at the point of use. Add shared packages and services as they gain a real consumer. No VM, container socket, paid API, AI model or cloud account is required to learn.

## Subsequent trust domains

1. Move queued tasks to Redis and Celery with idempotency keys, a lease, retries and a reconciler. A dedicated worker allocates ephemeral VM networks on separate physical infrastructure. The public API never holds hypervisor credentials.
2. Authorize a future terminal gateway via one-use, audience-bound session tickets and origin checks. It can reach only the leased guest. Fail closed on expiration, unavailable policy or failed isolation probes.
3. Separate organization roles from global permissions. Before exposing Campus require tenant-scoped foreign keys, forced row policies and adversarial cross-tenant tests with a non-owner DB role.
4. Use reviewed, versioned sources in a separate read-only retrieval index. Keep scoring keys, terminal streams, uploads and identity out of the Mentor context. No execution tools.
5. At deployment add an HTTPS edge, restricted service identities, encrypted backups and independent observability. Instrument latency, failures and resource use without collecting notes, answers or secrets. Scale stateless replicas after load and failure tests.
