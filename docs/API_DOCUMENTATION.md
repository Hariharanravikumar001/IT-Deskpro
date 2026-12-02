# ITDesk Pro – REST API Documentation

Base URL (Catalyst API Gateway / Advanced I/O): `/server/itdesk_api/api/v1`

All authenticated requests require `Authorization: Bearer <session_token>` (or Catalyst Auth header). All tenant-scoped endpoints resolve `org_id` strictly from the verified session token — never trusting client-supplied `org_id` overrides (except `platform_super_admin` platform routes).

## Standard Response Envelope

```json
{ "success": true, "data": { ... }, "meta": { "page": 1, "limit": 25, "total": 100 } }
```
Error format:
```json
{ "success": false, "error": { "code": "FORBIDDEN", "message": "Missing permission: changes:approve" } }
```

## Endpoint Groups

| Group | Endpoints | Permissions Required |
| :--- | :--- | :--- |
| **Health & Meta** | `GET /health`, `GET /meta/roles` | Public |
| **Auth & Onboarding** | `POST /auth/register-org`, `POST /auth/verify-email`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/accept-invite`, `GET /auth/me`, `POST /auth/mfa/toggle` | Public (login/register) / Authenticated (`/me`, `/logout`, `/mfa`) |
| **Organizations & Tenant** | `GET /org`, `PATCH /org`, `GET/POST /org/departments`, `GET/POST /org/locations`, `GET/POST /org/business-units`, `POST /org/onboarding/complete`, `GET /platform/orgs` | `org:manage` (`GET /org` authenticated; `/platform/*` requires `platform:manage`) |
| **Users, Roles & Invites** | `GET /users`, `POST /users/invite`, `PATCH /users/:id/role`, `PATCH /users/:id/status`, `GET /users/access-history` | `users:read`, `users:manage` |
| **Tickets & Self-Service** | `GET /tickets`, `POST /tickets`, `GET /tickets/:id`, `PATCH /tickets/:id`, `POST /tickets/:id/comments`, `POST /tickets/:id/attachments`, `POST /tickets/:id/escalate`, `POST /tickets/:id/reopen`, `POST /tickets/:id/feedback`, `GET /tickets/duplicates/check` | `tickets:create`, scoped read (`tickets:read_all` \| `read_dept` \| `read_assigned` \| own), `tickets:manage` |
| **Incidents & Problems** | `GET/POST /incidents`, `PATCH /incidents/:id`, `GET/POST /problems`, `PATCH /problems/:id`, `GET/POST /known-errors` | `tickets:read_all`, `incidents:major`, `problems:manage` |
| **SLAs & Escalation** | `GET/POST/PATCH /slas`, `GET /slas/events`, `POST /slas/evaluate` | `sla:manage` (read for operational roles) |
| **Assets, Licenses & Intelligence** | `GET/POST/PATCH /assets`, `POST /assets/:id/assign`, `POST /assets/:id/return`, `GET/POST/PATCH /licenses`, `GET /assets/intelligence` | `assets:read`, `assets:manage` |
| **Network, Servers & CMDB** | `GET/POST/PATCH /network-devices`, `GET/POST/PATCH /servers`, `GET/POST/PATCH /services`, `GET/POST/DELETE /cmdb/relationships`, `GET /cmdb/impact/:nodeId` | `network:manage`, `servers:manage`, `cmdb:manage` |
| **Access, Catalog & Lifecycle** | `GET/POST /access-requests`, `POST /access-requests/:id/provision`, `GET/POST /service-catalog`, `POST /service-catalog/:id/request`, `GET/POST/PATCH /lifecycle-workflows` | `access:request`, `access:provision`, `org:manage` |
| **Approvals & Changes** | `GET /approvals`, `POST /approvals/:id/decide`, `GET/POST/PATCH /changes` | `changes:create`, `changes:approve`, `access:approve`, `procurement:approve` |
| **Knowledge Base** | `GET/POST/PATCH /kb`, `POST /kb/:id/feedback`, `POST /kb/:id/review` | `kb:read`, `kb:manage` |
| **Remote Support** | `GET/POST/PATCH /remote-sessions`, `POST /remote-sessions/:id/consent` | `tickets:create` (consent), `remote:manage` |
| **Maintenance, Vendors, Procurement** | `GET/POST/PATCH /maintenance`, `GET/POST/PATCH /vendors`, `GET/POST/PATCH /contracts`, `GET/POST/PATCH /procurement` | `maintenance:manage`, `vendors:manage`, `procurement:request` |
| **Notifications, Analytics, Audit** | `GET /notifications`, `PATCH /notifications/:id/read`, `GET /analytics/overview`, `GET /analytics/service-health`, `GET /audit-logs`, `GET /audit-logs/export` | `analytics:read`, `audit:read` |
| **AI Assist, Automation, Integrations** | `POST /ai/analyze-ticket`, `POST /ai/draft-resolution`, `GET/POST/PATCH /automations`, `GET/PATCH /integrations`, `POST /integrations/:provider/test` | `ai:review`, `automation:manage`, `integrations:manage` |
