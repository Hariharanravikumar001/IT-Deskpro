# ITDesk Pro – Role & Permission Matrix (17 Enterprise Roles)

Every permission is enforced server-side in `functions/itdesk_api/src/middleware/rbac.ts`.

## Canonical Roles

| # | Role Key | Display Name | Scope |
| :---: | :--- | :--- | :--- |
| 1 | `platform_super_admin` | Platform Super Administrator | Cross-tenant platform governance |
| 2 | `org_owner` | Organization Owner | Full tenant governance & billing/subscription |
| 3 | `org_admin` | Organization Administrator | Full tenant admin, users, integrations, settings |
| 4 | `it_manager` | IT Manager | IT operations, SLAs, problems, changes, analytics |
| 5 | `service_desk_manager` | Service Desk Manager | Queue management, escalations, SLAs, KB, agents |
| 6 | `l1_support` | L1 Support Engineer | Triage, basic tickets/incidents, KB, remote assist |
| 7 | `l2_support` | L2 Support Engineer | Escalated tickets, hardware/software, problem linking |
| 8 | `l3_infra_engineer` | L3 Infrastructure Engineer | Deep incidents, servers, CMDB, root cause, changes |
| 9 | `network_admin` | Network Administrator | Network inventory, IPs, network incidents & changes |
| 10 | `system_admin` | System Administrator | Servers, OS/apps, access provisioning, maintenance |
| 11 | `security_admin` | Security Administrator | Access reviews, security incidents, audit logs, MFA/SSO |
| 12 | `asset_manager` | Asset Manager | Hardware/software inventory, lifecycle, licenses, CMDB |
| 13 | `procurement_manager` | Procurement Manager | Vendors, contracts, quotes, purchase requests |
| 14 | `department_manager` | Department Manager | Dept ticket visibility, dept approvals, onboarding |
| 15 | `employee` | Employee / End User | Self-service portal, own tickets/assets/requests, KB |
| 16 | `external_vendor` | External Vendor / Service Provider | Assigned vendor tickets/contracts/maintenance only |
| 17 | `auditor` | Auditor / Read-Only User | Read-only compliance, audit logs, reports, tickets/assets |

## Permission Keys & Role Mapping

- `platform:manage` → `platform_super_admin`
- `org:manage` → `platform_super_admin`, `org_owner`, `org_admin`
- `users:manage` → `platform_super_admin`, `org_owner`, `org_admin`, `security_admin`
- `users:read` → All roles except `external_vendor` (scoped to org; `employee` sees directory basic profile)
- `tickets:create` → All internal roles (`employee` through `platform_super_admin`)
- `tickets:read_all` → `platform_super_admin`, `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l1_support`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`, `auditor`
- `tickets:read_dept` → `department_manager` (own department + own tickets)
- `tickets:read_assigned` → `external_vendor` (assigned vendor tickets only)
- `tickets:manage` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l1_support`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`
- `incidents:major` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`
- `problems:manage` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`
- `sla:manage` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`
- `assets:read` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l1_support`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`, `asset_manager`, `procurement_manager`, `auditor` (plus `employee` sees own assigned assets)
- `assets:manage` → `org_owner`, `org_admin`, `it_manager`, `asset_manager`, `system_admin`, `network_admin`
- `network:manage` → `org_owner`, `org_admin`, `it_manager`, `network_admin`, `l3_infra_engineer`
- `servers:manage` → `org_owner`, `org_admin`, `it_manager`, `system_admin`, `l3_infra_engineer`
- `cmdb:manage` → `org_owner`, `org_admin`, `it_manager`, `asset_manager`, `l3_infra_engineer`, `system_admin`, `network_admin`
- `access:request` → All internal roles
- `access:approve` → `org_owner`, `org_admin`, `it_manager`, `security_admin`, `department_manager`
- `access:provision` → `org_owner`, `org_admin`, `system_admin`, `security_admin`
- `changes:create` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`, `asset_manager`
- `changes:approve` → `org_owner`, `org_admin`, `it_manager`, `security_admin`, `l3_infra_engineer`
- `kb:read` → All authenticated roles (public FAQs on landing)
- `kb:manage` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l1_support`, `l2_support`, `l3_infra_engineer`, `system_admin`, `network_admin`, `security_admin`
- `remote:manage` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l1_support`, `l2_support`, `l3_infra_engineer`, `system_admin`
- `maintenance:manage` → `org_owner`, `org_admin`, `it_manager`, `system_admin`, `network_admin`, `asset_manager`, `l3_infra_engineer`
- `vendors:manage` → `org_owner`, `org_admin`, `it_manager`, `procurement_manager`, `asset_manager`
- `procurement:request` → `org_owner`, `org_admin`, `it_manager`, `asset_manager`, `procurement_manager`, `department_manager`, `system_admin`, `network_admin`
- `procurement:approve` → `org_owner`, `org_admin`, `it_manager`, `procurement_manager`, `department_manager`
- `analytics:read` → `platform_super_admin`, `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `asset_manager`, `procurement_manager`, `security_admin`, `department_manager`, `auditor`
- `audit:read` → `platform_super_admin`, `org_owner`, `org_admin`, `security_admin`, `auditor`, `it_manager`
- `automation:manage` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`
- `integrations:manage` → `platform_super_admin`, `org_owner`, `org_admin`
- `ai:review` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l1_support`, `l2_support`, `l3_infra_engineer`, `security_admin`
- `security:manage` → `org_owner`, `org_admin`, `it_manager`, `security_admin`
- `pam:approve` → `org_owner`, `org_admin`, `security_admin`
- `audit:evidence` → `org_owner`, `org_admin`, `security_admin`, `auditor`
- `runbooks:execute` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`
- `budgets:manage` → `org_owner`, `org_admin`, `it_manager`, `procurement_manager`
- `workforce:manage` → `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`
