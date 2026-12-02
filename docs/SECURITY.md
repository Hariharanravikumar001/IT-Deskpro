# ITDesk Pro – Security & Compliance Architecture

1. **Tenant Isolation:** Every database query is scoped to `req.auth.orgId` extracted from the verified server-side session token. Cross-tenant resource lookups return `403 Forbidden` or `404 Not Found` and generate an `AuditLogs` security event.
2. **Backend RBAC Enforcement:** All 17 roles map to explicit permission keys evaluated by `requirePermission(...)` middleware before any business logic executes.
3. **Privilege Escalation Prevention:** Public `/auth/register-org` always creates a brand-new tenant and assigns `org_owner` for that tenant only. `platform_super_admin` cannot be self-registered via any public endpoint. Employee invites use single-use SHA-256 hashed tokens with expiry.
4. **Password & Token Security:** Passwords hashed with Node `crypto.scryptSync` + per-user random salt (`timingSafeEqual` verification). Session tokens signed with HMAC-SHA256 using server-side secret from Catalyst environment variables.
5. **Input Validation & Output Safety:** Strict request schema validation on all POST/PATCH payloads; React escapes all rendered text by default; CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`).
6. **File Upload Security (Catalyst Stratus):** Allowed MIME/extension allowlist, 10 MB size cap, sanitized object keys prefixed by `orgs/{org_id}/tickets/{ticket_id}/`.
7. **Rate Limiting & Safe Errors:** Sliding-window in-function rate limiter on auth and API endpoints; production error responses strip stack traces and never leak environment secrets.
8. **Immutable Audit Trail:** Auth events, ticket transitions, role changes, approvals, integration updates, and asset reassignments write append-only records to `AuditLogs`.
