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
| Scheduler → worker → hypervisor | Escape, persistence, resource exhaustion | No untrusted work on app hosts. Require signed images, dedicated hosts, guest VM isolation, enforced quotas, per-lease network, deny egress including metadata, host and control plane. Test reset, expiry, kill switch and orphan cleanup before enabling. |
| Terminal gateway → guest | Confused deputy, replay, host command execution | Enforce origin, principal, lease, target, ticket TTL, byte caps and revocation. Never attach a host shell. Verify cross-user denial and disconnection on expiry. |
| Mentor → retrieval | Prompt injection, grade leakage | Allow only reviewed text, no tools, local model, no private keys or answers in index. Test adversarial inputs before activation. |

## Retention and response

Revoke credentials on compromise, retain minimal event metadata for incident review and invalidate active sessions when disabling access. Remove dependent learning data on deletion. For production define approved purge windows for audit events, mail, backups and inactive accounts with the operator. Require tested restore, key rotation, dependency and image reviews, monitoring, abuse handling and independent security acceptance. This is a design and test target. See PROJECT_STATUS.md for implemented controls and gaps.

References: [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [Next.js CSP](https://nextjs.org/docs/app/guides/content-security-policy).
