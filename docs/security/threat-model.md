# Threat model and release gates

Protect credentials, private learning records, grades, instructor content, institutional boundaries and the networks outside the platform. Assume an unauthenticated visitor, a malicious student, a compromised lab guest, a dishonest author or a stolen device. Trust server-side policy, reviewed source and a managed secret store. Do not trust browser data, forwarded identity, lab data or generated text.

| Boundary | Failure mode | Required control and test |
| --- | --- | --- |
| Browser → identity | Credential stuffing, account discovery, fixation | Argon2id, bounded inputs, throttling, random opaque rotated session on login, generic recovery responses, hashed one-use tokens and session expiry. Exercise replay, logout and recovery. |
| Browser → writes | CSRF, script injection, leaked tokens | Exact trusted Origin and custom request header on writes, same-site HTTP-only cookies, TLS in hosted mode, nonce CSP, React text rendering. Never log tokens or render arbitrary HTML. Test a foreign origin and stored text. |
| Learner → records | Insecure object access, forged completion, duplicate points | Derive owner from session, scope reads and writes, validate published IDs and option membership, grade privately and transact once. Test two accounts and repeated submissions. |
| Staff → control plane | Role escalation, lockout | Deny by default. Require server permissions, constrained operations and auditable mutations. No default admin password. Require stronger authentication before external deployment. |
| Content → learner | Stored script execution, answer leakage | Reviewed data, no arbitrary MDX, HTML or remote includes. Explicit public projections. Inspect responses and web artifacts for secrets. |
| API → mail / data | SSRF, unintended delivery, sensitive backups | Fixed operator-configured hosts. No user URLs. Dev spool outside static files, restricted filesystem, expiring single-use tokens. Test restore and deletion. |
| Campus → database | Cross-tenant references and reports | Gate on tenant membership, composite keys and forced RLS. Test under a restricted application role, including exports and background jobs. |
| Student → browser machine | Reuse of another student's assignment, answer disclosure, fraudulent credit | Require a session, student permission and policy acceptance. Enforce one lease per account, expiry, owner checks, attempt limits and one credit per objective. Exercise conflicting launches, wrong flags, duplicates, stop, suspension, forged IDs and account deletion. Never log boot data, flag values or terminal I/O. |
| Guest → browser | Malicious output, network access or runaway guest | Run the pinned guest in a dedicated worker with no virtual NIC, relay or shared filesystem. Give the worker its own restrictive CSP. Limit serial output, render plain text, check asset hashes, bound guest memory and terminate the worker on teardown. Test corrupted firmware, loopback-only guest interfaces and fresh files on reboot. |
| Scheduler → worker → hypervisor | Escape, persistence, resource exhaustion | No untrusted work on app hosts. Require signed images, dedicated hosts, guest VM isolation, enforced quotas, per-lease network, deny egress including metadata, host and control plane. Test reset, expiry, kill switch and orphan cleanup before enabling. |
| Terminal gateway → guest | Confused deputy, replay, host command execution | Enforce origin, principal, lease, target, ticket TTL, byte caps and revocation. Never attach a host shell. Verify cross-user denial and disconnection on expiry. |
| Mentor → retrieval | Prompt injection, grade leakage | Allow only reviewed text, no tools, local model, no private keys or answers in index. Test adversarial inputs before activation. |

## Local practice boundary

The browser is controlled by the learner. It can inspect guest memory and private boot media. A valid per-run receipt proves possession of a value. It cannot prove which commands the student used. This practice credit stays separate from XP, competitive rankings and credentials. The server authorizes an assignment per account. It cannot prevent local copies, run a remote kill switch inside an untrusted browser or retract downloaded data.

The public web bundle and static kernel contain no answers. Only the authenticated owner gets a temporary archive of source records. A private random seed in PostgreSQL drives independent server checks. A changed API switch blocks new media and grading. Existing assignments time out after 20 minutes. The worker's [content security policy](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers#content_security_policy) prohibits connections and child workers. The app never accepts terminal input as an API operation. Browser or emulator bugs, tampering on the learner's device and local resource consumption remain risks. Keep production and all remotely hosted execution closed pending independent acceptance.

## Retention and response

Revoke credentials on compromise, retain minimal event metadata for incident review and invalidate active sessions when disabling access. Remove dependent learning data on deletion. For production define approved purge windows for audit events, mail, backups and inactive accounts with the operator. Require tested restore, key rotation, dependency and image reviews, monitoring, abuse handling and independent security acceptance. This is a design and test target. See PROJECT_STATUS.md for implemented controls and gaps.

References: [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [Next.js CSP](https://nextjs.org/docs/app/guides/content-security-policy).

## Firebase identity boundary

The API sends passwords over HTTPS to Firebase Authentication and checks account details using the returned ID token. It accepts no client-supplied UID, verification state or roles. Firebase profiles store the UID and password update time without a password hash. Keep the configured project fixed. An incorrect project or a reused UID risks crossing identity boundaries. Preserve independent app suspension and session revocation, and review provider revocation latency before hosting.

Google popup tokens stay in browser memory during exchange. The API uses Firebase account lookup before reading token claims. It requires the configured issuer and audience, a matching verified email and UID, a Google sign-in within five minutes and an active app account. An atomic unique digest entry prevents reuse of a successful exchange. Deletion requires separate proof for the session owner. Keep token bodies out of logs, analytics and error messages.
