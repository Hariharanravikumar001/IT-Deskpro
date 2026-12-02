# ITDesk Pro – Enterprise Product Requirements Document (PRD V2)

**Platform:** ITDesk Pro (`ITDeskpro`) – Enterprise IT Service Management & Infrastructure Support Platform  
**Architecture:** React 19 + TypeScript + Bootstrap 5 Frontend | Zoho Catalyst Serverless Functions (`itdesk_api`, `itdesk_cron`), Data Store, Stratus, Signals & Scheduler Backend | Zoho Ecosystem Adapters  
**Document Status:** First Deliverable – Architecture, Specification & Roadmap for Enterprise Expansion V2 (30 New Modules)  
**Compliance Principle:** Existing implemented & tested features (Core + Expansion V1 + Auth/UI V1.5) are tracked separately from **Proposed V2 Modules (Not Yet Implemented)** so no feature is claimed complete until implemented and tested.

---

## 1. Existing Feature Inventory (Implemented & Tested)

### 1.1 Core ITSM Platform (25 Foundational Modules)
1. **Organization & Multi-Tenant Management**: Isolated tenants (`Organizations`), Business Units, Departments, Locations, Onboarding Wizard.
2. **User, Identity & 17-Role RBAC**: `Users`, `UserInvitations`, `UserRoleAssignments`, server-enforced RBAC across 17 canonical roles, Email Verification, MFA toggle, Google Sign-In routing + 6-digit Email OTP Password Recovery.
3. **Employee Self-Service Portal**: Ticket intake, service catalog requests, KB search, remote consent approvals.
4. **Advanced Ticket Management**: SLA-tracked tickets, comments (public + internal engineering notes), ticket history, Stratus attachments, duplicate checks, reopening/escalation.
5. **Incident & Major Incident Management**: Impact/urgency scoring, Major Incident Commander declaration, resolution verification.
6. **Problem & Known Error Database (KEDB)**: Problem records, RCA tracking, workarounds, permanent fixes.
7. **SLA & Escalation Engine**: Priority SLA policies, business hours/holiday JSON config, breach detection via `itdesk_cron` + `/slas/evaluate`.
8. **IT Asset Management**: Hardware inventory, warranty expiry tracking, asset assignments, disposal lifecycle.
9. **Hardware & Software Support**: Device/OS/driver/software installation intake & routing.
10. **Network & IPAM Management**: Routers, switches, firewalls, access points, VPN gateways, IP/subnet/VLAN records.
11. **Server & Infrastructure Management**: Server inventory (`healthy`/`degraded`/`offline`), OS, specs, environment tagging.
12. **CMDB & Dependency Mapping**: Directed service/infrastructure/asset dependency graph & blast radius calculation (`analyzeCmdbBlastRadius`).
13. **Service Catalog**: Requestable standardized IT services with tier criticality routing.
14. **Access Governance**: Application access request submission, multi-step approvals, provisioning handoff.
15. **Multi-Level Approval Workflows**: Change, access, and procurement approval queues with decision audit trail.
16. **Change Management (CAB)**: Standard/Normal/Emergency changes, implementation & rollback plans, post-implementation review.
17. **Knowledge Base & SOPs**: Markdown articles, version history, review states (`draft`, `in_review`, `published`, `archived`), helpfulness voting.
18. **Remote Support Integration**: Remote sessions (`zoho_assist`/`internal_session`), mandatory requester consent.
19. **Preventive Maintenance**: Scheduled server/network/asset/service maintenance checklists.
20. **Vendor & Contract Management**: Vendor directory, performance score, contract renewal tracking.
21. **Procurement Management**: Purchase requests tied to vendors & budget approvals.
22. **Workflow Automation Builder**: Event-driven triggers (`ticket_created`, `ticket_updated`, `sla_breach`, `change_submitted`, `asset_warranty_expiring`).
23. **Audit & Compliance Logs**: Immutable action trail (`AuditLogs`) with CSV export.
24. **IT Operations Analytics & Notifications**: Ticket/SLA/asset rollups + in-app notification center.
25. **Public SaaS Landing Page & Platform Admin**: Bootstrap 5 responsive landing page, multi-tenant platform view, honest Zoho integration status adapter checks.

### 1.2 Enterprise Expansion V1 (28 Modules – Implemented & Verified on Catalyst)
1. AI Ticket Classification & Prioritization (`reasoning_factors`, human review required)
2. AI Root Cause Analysis Assistant (`POST /ai/root-cause`)
3. AI Troubleshooting Copilot (`POST /ai/copilot`)
4. Similar Incident Detection
5. AI Knowledge Article Generation (saved strictly as `draft`, `requires_human_review: true`)
6. Multilingual Employee Support (`en`, `es`, `fr`, `de`, `hi`, `ta`)
7. IT Operations Command Center (`CommandCenterPage`)
8. Event-to-Incident Automation (`MonitoringEvents` ingest, auto-ticket & correlate)
9. Predictive SLA Alerts (`>=75%` elapsed / `<=30m` remaining)
10. Incident Correlation Clusters
11. Service Dependency Mapping
12. Change Impact Analysis (`GET /changes/:id/impact`)
13. Automated Runbooks (human-authorization enforced)
14. Conversational IT Virtual Assistant (tenant & requester scoped)
15. Employee Experience Scoring (`EXS`, CSAT, KB helpfulness)
16. IT Support Appointment Booking (`SupportAppointments`)
17. IT Equipment Reservation (`EquipmentReservations` with `409` overlap detection)
18. Automated Employee Onboarding & Offboarding Checklists
19. Privileged Access Management (`PrivilegedAccessRequests`, self-approval denied `403`)
20. Access Certification Campaigns (`AccessCertifications`)
21. Security Incident Management (`SecurityIncidents` with TLP level & containment state)
22. Vulnerability Tracking (`Vulnerabilities` with CVSS severity)
23. Audit Evidence Management (`AuditEvidence`, SOC2/ISO27001/HIPAA with segregation of duties)
24. Software License Compliance (`over_allocated`, `under_utilized`, reclaimable savings)
25. IT Budget Management (`ITBudgets` variance vs actual spend)
26. Asset Lifecycle Intelligence (3y+ EOL candidates & replacement budget estimation)
27. Engineer Skill & Workload Management (`EngineerProfiles` & utilization ranking)
28. IT Service Performance Scorecards (`A`–`D` grading across SLA, CSAT, and health)

---

## 2. Duplicate Feature Analysis & Consolidation Map

Before introducing the **30 V2 modules**, every proposed module was audited against existing tables, services, and UI routes to eliminate duplicate functionality:

| V2 Module | Overlapping Existing Capability | Consolidation & Non-Duplication Strategy |
| :--- | :--- | :--- |
| **1. Endpoint Management Center** | `Assets` (hardware inventory) | Extends `Assets` via `EndpointTelemetry` & agent heartbeats linked to `asset_id` rather than duplicating laptop/desktop rows. |
| **2. Patch Management** | `MaintenanceSchedules` & `Vulnerabilities` | Connects CVEs (`Vulnerabilities`) and asset endpoints (`EndpointTelemetry`) to scheduled `PatchRollouts` using Maintenance windows. |
| **3. Configuration Drift Detection** | `Servers`, `NetworkDevices`, `CMDBRelationships` | Snapshots desired configuration baselines (`ConfigBaselines`) and raises `MonitoringEvents` / Drift alerts on mismatch. |
| **4. Backup & Disaster Recovery Center** | `Servers`, `MaintenanceSchedules` | Adds `BackupJobs` and `RecoveryDrills` referencing `server_id`/`service_id` (read/record DR evidence without duplicating server inventory). |
| **5. Infrastructure Capacity Planning** | `Servers`, `MonitoringEvents`, `ITBudgets` | Aggregates CPU/memory/storage trend samples from `CapacityMetrics` against `Servers` to forecast exhaustion dates. |
| **6. Omnichannel Ticket Intake** | `Tickets` + Zoho Cliq/Desk adapters | Normalizes email, Zoho Cliq slash/bot messages, Web Widget, and portal submissions into `Tickets` with `intake_channel` & `OmnichannelLogs`. |
| **7. Ticket Merge and Split** | `Tickets`, `TicketComments`, `TicketHistory` | Operates directly on `Tickets` using `parent_ticket_id` & `TicketLinks` without creating a separate ticket table. |
| **8. Intelligent Ticket Routing** | `EngineerProfiles`, `AutomationRules`, `aiService` | Uses `EngineerProfiles` skill & active load ranking + routing rules (`RoutingPolicies`) to recommend/assign `assignee_id`. |
| **9. Major Incident Communication Portal** | `Incidents`, `Services`, `Notifications` | Adds external/internal `StatusUpdates` tied to existing `Incidents` and pushes to subscribed employees (`ServiceSubscriptions`). |
| **10. Automated Service Request Fulfillment** | `Services`, `Approvals`, `Runbooks`, `AccessRequests` | Links `Services.fulfillment_runbook_id` so approved catalog requests trigger human-authorized runbook/provisioning steps. |
| **11. Identity Lifecycle Management** | `LifecycleWorkflows`, `Users`, Zoho Directory | Unifies directory sync states (`IdentitySyncEvents`) and multi-app deprovisioning inside existing `LifecycleWorkflows`. |
| **12. MFA Enrollment Tracking** | `Users.mfa_enabled` | Tracks factor types (`totp`, `webauthn`, `zoho_oneauth`), grace deadlines, and compliance via `MFAEnrollments` tied to `user_id`. |
| **13. Security Policy Acknowledgement** | `KnowledgeArticles` (`category='policy'`) | Uses existing policy articles + `PolicyAcknowledgements` per user/version instead of duplicating document storage. |
| **14. Device Compliance Center** | `Assets` + Endpoint telemetry | Evaluates disk encryption, OS version, EDR agent, and firewall state via `DeviceComplianceChecks` linked to `asset_id`. |
| **15. Security Exception Management** | `Vulnerabilities`, `Approvals`, `AuditLogs` | Adds time-bound `SecurityExceptions` with compensating controls, Security Admin + IT Manager approval, and auto-expiry via Cron/Scheduler. |
| **16. IT Project Management** | `ChangeRequests`, `PurchaseRequests` | Adds `ITProjects` and `ProjectTasks` linking infrastructure changes, budgets, and milestones without duplicating CAB change records. |
| **17. IT Budget Forecasting** | `ITBudgets`, `Assets`, `SoftwareLicenses`, `PurchaseRequests` | Enhances `ITBudgets` with multi-quarter `BudgetForecasts` driven by EOL asset replacements (#26 V1) and capacity plans (#5 V2). |
| **18. Vendor SLA Monitoring** | `Vendors`, `Contracts`, `Tickets` | Computes breached vs on-time vendor response metrics in `VendorSLARecords` mapped to `vendor_id` and `contract_id`. |
| **19. Service Availability Reporting** | `Services`, `Incidents`, `ServiceScorecards` | Computes monthly/quarterly uptime %, MTBF, and MTTR from `AvailabilityWindows` and `Incidents` (`Services` extension). |
| **20. IT Knowledge Certification** | `KnowledgeArticles`, `EngineerProfiles` | Adds peer review cycles, expiry dates, and engineer quiz/sign-off (`KnowledgeCertifications`) referencing `article_id`. |
| **21. Employee IT Timeline** | `Tickets`, `Assets`, `AccessRequests`, `SupportAppointments`, `EquipmentReservations` | Read-only chronological aggregation view per employee (`requester_id`/`assigned_user_id`); zero duplicate tables. |
| **22. Smart Self-Service Recommendations** | `KnowledgeArticles`, `Services`, `aiService` | Suggests proactive fixes/requests from user's assigned `Assets`, department, and recent `ServiceSubscriptions`. |
| **23. IT Support Feedback & Surveys** | `Tickets.feedback_rating`, `computeEmployeeExperience` | Adds structured multi-question post-ticket/post-onboarding `SurveyResponses` feeding into `EXS` analytics. |
| **24. Mobile Technician Workspace** | `Tickets`, `Assets`, `Runbooks`, `AppShell` | Responsive mobile-first technician route (`/app/mobile-tech`) built with Bootstrap 5 responsive cards, quick status actions, and asset tag lookup. |
| **25. IT Service Status Subscriptions** | `Services`, `Notifications` | Stores `ServiceSubscriptions` per user/channel (`in_app`, `email`, `zoho_cliq`) for outage & maintenance alerts (#9 V2). |
| **26. IT Troubleshooting Lab** | `Problems`, `KnownErrors`, `Runbooks` | Isolated sandbox diagnostic workbook (`DiagnosticLabs`) tagged `is_simulation: true` where engineers test steps safely. |
| **27. IT Knowledge Graph** | `CMDBRelationships`, `KnowledgeArticles`, `Problems`, `Tickets`, `Assets` | Builds an interactive graph index (`KnowledgeGraphEdges`) linking symptoms, CIs, KB articles, and root causes. |
| **28. IT Service Simulator** | `Services`, `CMDBRelationships` | Runs what-if outage/load simulations (`SimulationRuns`) strictly labeled `is_simulation: true` so synthetic scenarios never mix with live KPIs. |
| **29. Resolution Quality Scoring** | `Tickets`, `TicketComments`, `Tickets.feedback_rating` | Evaluates completeness, KB linkage, SLA adherence, and CSAT into `ResolutionQualityScores` for coaching. |
| **30. IT Operations Digital Twin** | `Servers`, `NetworkDevices`, `CMDBRelationships`, `MonitoringEvents`, `CapacityMetrics` | Unified topology + live telemetry + simulated forecast overlay (`DigitalTwinSnapshots`) with explicit live-vs-simulated badges. |

---

## 3. Feature Dependency Matrix

| Pillar | Module | Depends On (Existing / V2) | Enablers / Consumers |
| :--- | :--- | :--- | :--- |
| **Infra** | 1. Endpoint Management | `Assets`, `Users`, `Stratus` | Patch Mgmt (#2), Device Compliance (#14), Employee Timeline (#21) |
| **Infra** | 2. Patch Management | Endpoint (#1), `Vulnerabilities`, `MaintenanceSchedules` | Security Exceptions (#15), Service Availability (#19) |
| **Infra** | 3. Config Drift Detection | `Servers`, `NetworkDevices`, `CMDBRelationships` | `MonitoringEvents`, Change Impact, Digital Twin (#30) |
| **Infra** | 4. Backup & DR Center | `Servers`, `Services`, `AuditEvidence` | Service Availability (#19), Audit Compliance |
| **Infra** | 5. Capacity Planning | `Servers`, `MonitoringEvents` | IT Budget Forecasting (#17), Digital Twin (#30) |
| **Desk** | 6. Omnichannel Intake | `Tickets`, Zoho Cliq / Desk / Mail | Intelligent Routing (#8), Merge/Split (#7) |
| **Desk** | 7. Ticket Merge & Split | `Tickets`, `TicketComments`, `SLAEngine` | Resolution Quality (#29), Correlation |
| **Desk** | 8. Intelligent Routing | `EngineerProfiles`, `Tickets`, `aiService` | Mobile Tech Workspace (#24), Resolution Quality (#29) |
| **Desk** | 9. Major Incident Portal | `Incidents`, `Services` | Service Subscriptions (#25), Service Availability (#19) |
| **Desk** | 10. Auto Request Fulfillment | `Services`, `Approvals`, `Runbooks`, `AccessRequests` | Identity Lifecycle (#11), Smart Self-Service (#22) |
| **Security** | 11. Identity Lifecycle | `LifecycleWorkflows`, `Users`, Zoho Directory | MFA Tracking (#12), Policy Ack (#13) |
| **Security** | 12. MFA Enrollment Tracking | `Users`, Zoho Directory | Device Compliance (#14), Audit Evidence |
| **Security** | 13. Security Policy Ack | `KnowledgeArticles`, `Users` | Audit Evidence, Compliance Dashboard |
| **Security** | 14. Device Compliance | Endpoint (#1), MFA (#12), `Assets` | Access Governance, Security Exceptions (#15) |
| **Security** | 15. Security Exceptions | `Vulnerabilities`, Device Compliance (#14), `Approvals` | Risk Register, Audit Evidence |
| **Business** | 16. IT Project Management | `ChangeRequests`, `ITBudgets`, `Users` | Budget Forecasting (#17), Service Scorecards |
| **Business** | 17. Budget Forecasting | `ITBudgets`, `Assets` (EOL), Capacity (#5), Projects (#16) | Procurement, Executive Dashboard |
| **Business** | 18. Vendor SLA Monitoring | `Vendors`, `Contracts`, `Tickets` | Procurement Renewals, Service Scorecards |
| **Business** | 19. Service Availability | `Services`, `Incidents`, Backup/DR (#4), Major Comms (#9) | Digital Twin (#30), Service Simulator (#28) |
| **Business** | 20. Knowledge Certification | `KnowledgeArticles`, `Users` | Smart Self-Service (#22), Knowledge Graph (#27) |
| **EX** | 21. Employee IT Timeline | `Tickets`, `Assets`, `AccessRequests`, `SupportAppointments` | Smart Self-Service (#22), Onboarding |
| **EX** | 22. Smart Self-Service | Timeline (#21), `KnowledgeArticles`, `Services`, `Assets` | Virtual Assistant, Ticket Deflection |
| **EX** | 23. Feedback & Surveys | `Tickets`, `EXS`, `Notifications` | Resolution Quality (#29), Service Scorecards |
| **EX** | 24. Mobile Tech Workspace | `Tickets`, `Assets`, `Runbooks`, Bootstrap 5 Mobile UI | Intelligent Routing (#8), Onsite Support |
| **EX** | 25. Service Status Subscriptions | `Services`, Major Incident Portal (#9), `Notifications` | Employee Portal, Zoho Cliq Broadcasts |
| **Diff** | 26. Troubleshooting Lab | `Problems`, `KnownErrors`, `Runbooks` | Knowledge Graph (#27), Knowledge Cert (#20) |
| **Diff** | 27. Knowledge Graph | `CMDBRelationships`, `KnowledgeArticles`, `Problems`, `Tickets` | AI Copilot, Root Cause Assistant, Lab (#26) |
| **Diff** | 28. IT Service Simulator | `Services`, `CMDBRelationships`, Availability (#19) | Digital Twin (#30), CAB Risk Review |
| **Diff** | 29. Resolution Quality Scoring | `Tickets`, `TicketComments`, Surveys (#23), `KnowledgeArticles` | Engineer Coaching, Scorecards |
| **Diff** | 30. IT Operations Digital Twin | `Servers`, `NetworkDevices`, Drift (#3), Capacity (#5), Simulator (#28) | Operations Command Center, Capacity (#5) |

---

## 4. Detailed Functional & Technical Specifications (Modules #1–#30)

### Pillar A: Infrastructure Management (Modules #1–#5)

#### V2-01. Endpoint Management Center
- **Business Purpose:** Provide real-time visibility into employee workstations and mobile endpoints (OS build, disk encryption, agent check-in, hardware health) so IT teams can support hybrid workforces proactively.
- **User Roles:** `asset_manager`, `system_admin`, `security_admin`, `l2_support`, `l3_infra`, `it_manager`, `org_admin`, `auditor` (read-only).
- **Complete Workflow:** Endpoint agent or MDM sync reports telemetry -> mapped to existing `Assets` record via `asset_id` -> dashboard highlights stale check-ins (>7d), low disk, or pending reboots -> technician creates linked incident or triggers remote support consent session.
- **User Interfaces:** Endpoint Fleet Dashboard (`/app/endpoints`) with Bootstrap KPI cards, OS distribution bar chart, searchable table, and device drawer.
- **React Components:** `EndpointCenterPage`, `EndpointFleetTable`, `EndpointDetailDrawer`, `EndpointHealthBadge`.
- **Catalyst Data Store Tables & Relationships:** `EndpointTelemetry` (`org_id`, `asset_id -> Assets.ROWID`, `hostname`, `os_family`, `os_version`, `agent_version`, `disk_free_pct`, `memory_gb`, `encryption_enabled`, `last_checkin_at`, `health_status`).
- **REST API Endpoints:** `GET /api/v1/endpoints`, `POST /api/v1/endpoints/checkin`, `GET /api/v1/endpoints/:assetId`, `POST /api/v1/endpoints/:assetId/diagnostic-ticket`.
- **Required Zoho Integrations:** Catalyst Data Store, Catalyst Signals (stale endpoint alert), optional Zoho Assist session handoff.
- **Backend Authorization:** `requirePermission('assets:read')` for GET; `requirePermission('assets:manage', 'servers:manage')` for ingest/actions; tenant `org_id` verified on `asset_id`.
- **Audit Requirements:** Log `endpoint.diagnostic_triggered` and `endpoint.telemetry_updated` to `AuditLogs`.
- **Error Handling:** Reject unmapped `asset_id` (`404 ASSET_NOT_FOUND`), invalid numeric telemetry (`400 VALIDATION_ERROR`).
- **Test Cases:** Cross-tenant telemetry isolation (`403`), stale endpoint flagging, diagnostic ticket creation linked to `asset_id`.
- **External Dependencies:** Endpoint MDM/agent webhook payload or Zoho Assist/MDM export; no fabricated telemetry allowed.
- **Estimated Implementation Complexity:** Medium (3–4 days).

#### V2-02. Patch Management
- **Business Purpose:** Coordinate OS and application patch campaigns across endpoints and servers, tying CVE urgency (`Vulnerabilities`) to controlled rollout waves and rollback readiness.
- **User Roles:** `system_admin`, `security_admin`, `network_admin`, `l3_infra`, `it_manager`, `change_manager`/`org_admin`, `auditor` (read-only).
- **Complete Workflow:** Admin creates `PatchCampaign` targeting CVE or OS update -> selects asset/server cohort & rollout wave -> CAB approval if production/high-risk -> executes/records per-device status -> verifies closure and updates linked `Vulnerabilities.status = 'patched'`.
- **User Interfaces:** Patch Management Console (`/app/patches`) with rollout progress bars, pending approvals badge, and failed patch retry/ticket creation.
- **React Components:** `PatchManagementPage`, `PatchCampaignModal`, `PatchRolloutTable`, `PatchWaveProgress`.
- **Catalyst Data Store Tables & Relationships:** `PatchCampaigns` (`org_id`, `cve_id`, `title`, `target_os`, `target_scope`, `scheduled_window`, `requires_approval`, `status`), `PatchTargets` (`org_id`, `campaign_id -> PatchCampaigns.ROWID`, `ci_type`, `ci_id`, `status`, `applied_at`, `error_message`).
- **REST API Endpoints:** `GET/POST /api/v1/patches/campaigns`, `POST /api/v1/patches/campaigns/:id/approve`, `PATCH /api/v1/patches/targets/:id`.
- **Required Zoho Integrations:** Catalyst Scheduler/Cron (window reminders), optional Zoho Cliq notification.
- **Backend Authorization:** `requirePermission('servers:manage', 'network:manage', 'security:manage')`; production approval requires `changes:approve`.
- **Audit Requirements:** Log `patch.campaign_created`, `patch.campaign_approved`, `patch.target_updated`.
- **Error Handling:** Prevent campaign rollout if `requires_approval` is true and approval is pending (`403 APPROVAL_REQUIRED`).
- **Test Cases:** Pre-approval enforcement, CVE auto-status check, failed patch incident escalation.
- **External Dependencies:** RMM/MDM/OS patch agent reporting hooks.
- **Estimated Implementation Complexity:** High (5–6 days).

#### V2-03. Configuration Drift Detection
- **Business Purpose:** Detect unauthorized or accidental configuration changes on production servers and network devices before they cause outages or security exposure.
- **User Roles:** `l3_infra`, `system_admin`, `network_admin`, `security_admin`, `it_manager`, `auditor`.
- **Complete Workflow:** Engineer registers approved JSON/hash baseline (`ConfigBaselines`) for server/network CI -> periodic snapshot ingested -> diff checks keys against baseline -> mismatch records `ConfigDriftEvents`, opens `MonitoringEvent` / optional `ChangeRequest` review -> engineer either remediates CI or approves baseline update with human sign-off.
- **User Interfaces:** Configuration Drift Inspector inside Infrastructure / Command Center (`/app/drift`) showing side-by-side baseline vs observed diff viewer.
- **React Components:** `ConfigDriftPage`, `BaselineEditorModal`, `DriftDiffViewer`.
- **Catalyst Data Store Tables & Relationships:** `ConfigBaselines` (`org_id`, `ci_type`, `ci_id`, `baseline_hash`, `baseline_json`, `approved_by`), `ConfigDriftEvents` (`org_id`, `baseline_id -> ConfigBaselines.ROWID`, `ci_id`, `observed_hash`, `diff_summary_json`, `severity`, `status`, `remediated_by`).
- **REST API Endpoints:** `GET/POST /api/v1/drift/baselines`, `POST /api/v1/drift/check`, `POST /api/v1/drift/:id/acknowledge`.
- **Required Zoho Integrations:** Catalyst Data Store, Catalyst Cron (periodic drift checks), Zoho Cliq alert.
- **Backend Authorization:** `requirePermission('servers:manage', 'network:manage', 'security:manage')`; `auditor` read-only.
- **Audit Requirements:** Log `config.baseline_approved` and `config.drift_detected` / `remediated` to `AuditLogs`.
- **Error Handling:** Malformed baseline JSON (`400`), immutable approved baseline history preserved.
- **Test Cases:** Hash match returns no drift; tampered key triggers `ConfigDriftEvent` + `MonitoringEvent`; human approval required to promote observed state to baseline.
- **External Dependencies:** Configuration management agent (Ansible/Chef/SSH collector webhook).
- **Estimated Implementation Complexity:** Medium-High (4–5 days).

#### V2-04. Backup and Disaster Recovery Center
- **Business Purpose:** Track backup job verification, RPO/RTO compliance, and scheduled disaster recovery failover drills across business-critical services.
- **User Roles:** `l3_infra`, `system_admin`, `security_admin`, `it_manager`, `org_admin`, `auditor`.
- **Complete Workflow:** Register backup policy per `server_id`/`service_id` -> ingest backup job status (success/warning/failed) -> failed backup creates critical alert/ticket -> quarterly DR drill executes and stores run-sheet evidence in Catalyst Stratus + links to `AuditEvidence`.
- **User Interfaces:** Backup & DR Readiness Dashboard (`/app/backup-dr`) with RPO/RTO matrix, backup success streak, and DR Drill logger.
- **React Components:** `BackupDrPage`, `BackupJobTable`, `DrDrillModal`, `RtoComplianceCard`.
- **Catalyst Data Store Tables & Relationships:** `BackupJobs` (`org_id`, `ci_type`, `ci_id`, `target_rpo_minutes`, `last_backup_at`, `size_mb`, `verification_status`), `RecoveryDrills` (`org_id`, `service_id`, `drill_date`, `achieved_rto_minutes`, `outcome`, `evidence_stratus_key`, `conductor_id`).
- **REST API Endpoints:** `GET/POST /api/v1/dr/backups`, `POST /api/v1/dr/backups/report`, `GET/POST /api/v1/dr/drills`.
- **Required Zoho Integrations:** Catalyst Stratus (DR drill signoff PDF/logs), Catalyst Signals (missed RPO trigger).
- **Backend Authorization:** `requirePermission('servers:manage', 'org:manage')` for writes; `audit:read` for auditors.
- **Audit Requirements:** Every backup failure and DR drill signoff written to `AuditLogs`.
- **Error Handling:** Negative RPO/RTO validation (`400`), oversized/disallowed MIME Stratus upload rejected (`400`).
- **Test Cases:** RPO threshold breach auto-flagging, DR drill evidence upload to Stratus, auditor read-only enforcement.
- **External Dependencies:** Backup provider webhook (AWS Backup, Veeam, etc.).
- **Estimated Implementation Complexity:** Medium (3–4 days).

#### V2-05. Infrastructure Capacity Planning
- **Business Purpose:** Project CPU, RAM, storage, and IP subnet exhaustion ahead of bottlenecks so IT procurement and infrastructure scaling happen proactively.
- **User Roles:** `l3_infra`, `system_admin`, `network_admin`, `it_manager`, `procurement_manager`, `org_owner`.
- **Complete Workflow:** Ingest time-series utilization snapshots (`CapacityMetrics`) -> regression/trend service calculates 30/60/90-day projected saturation -> flags CIs crossing 85% threshold -> manager links forecast directly to `PurchaseRequest` or `ITBudget` forecast (#17).
- **User Interfaces:** Capacity Forecast Dashboard (`/app/capacity`) with utilization gauge cards, threshold alerts, and simulated headroom slider (labeled simulated if adjusted).
- **React Components:** `CapacityPlanningPage`, `CapacityForecastChart`, `BottleneckAlertList`.
- **Catalyst Data Store Tables & Relationships:** `CapacityMetrics` (`org_id`, `ci_type`, `ci_id`, `cpu_pct`, `memory_pct`, `storage_pct`, `recorded_at`), `CapacityForecasts` (`org_id`, `ci_id`, `days_to_threshold`, `projected_exhaustion_date`, `recommended_action`).
- **REST API Endpoints:** `GET /api/v1/capacity/forecasts`, `POST /api/v1/capacity/metrics`, `POST /api/v1/capacity/evaluate`.
- **Required Zoho Integrations:** Catalyst Cron (daily forecast recalculation), optional Zoho Analytics sync.
- **Backend Authorization:** `requirePermission('analytics:read')` for read; `requirePermission('servers:manage', 'network:manage')` for ingestion.
- **Audit Requirements:** Log threshold changes and forecast-driven procurement triggers.
- **Error Handling:** Handle <2 data points gracefully (`insufficient_history`, never fabricate fake exhaustion dates).
- **Test Cases:** Insufficient samples return honest `insufficient_history`; rising trend produces accurate days-to-85% calculation.
- **External Dependencies:** Server/cloud metrics agent or Zoho Site24x7/telemetry feed.
- **Estimated Implementation Complexity:** Medium (4 days).

---

### Pillar B: Advanced Service Desk (Modules #6–#10)

#### V2-06. Omnichannel Ticket Intake
- **Business Purpose:** Unify support requests arriving from web portal, email gateways, Zoho Cliq bot/commands, Zoho Desk, and SalesIQ into a single deduplicated `Tickets` queue.
- **User Roles:** `employee`, `l1_support`, `l2_support`, `service_desk_manager`, `org_admin`.
- **Complete Workflow:** Incoming message arrives at `/api/v1/intake/:channel` with signed channel secret/user match -> maps sender email to tenant `Users` -> creates or threads comment onto existing `Tickets` row -> records `OmnichannelReceipts` tracking external message/thread IDs.
- **User Interfaces:** Omnichannel Queue Filter in `TicketsPage` (channel badge: `portal`, `email`, `cliq`, `desk`, `salesiq`) + Channel Configuration tab in Integrations.
- **React Components:** `ChannelSourceBadge`, `OmnichannelIntakeSettings`, `TicketChannelFilter`.
- **Catalyst Data Store Tables & Relationships:** Extend `Tickets` (`intake_channel`, `external_thread_ref`); add `OmnichannelReceipts` (`org_id`, `channel`, `external_message_id`, `ticket_id -> Tickets.ROWID`, `sender_email`, `received_at`).
- **REST API Endpoints:** `POST /api/v1/intake/webhook/:channel`, `GET /api/v1/intake/receipts`.
- **Required Zoho Integrations:** Zoho Cliq, Zoho Desk, Zoho SalesIQ, Catalyst Mail/Webhook receiver.
- **Backend Authorization:** Channel webhooks validate HMAC signature or authenticated org API token; UI receipt view requires `tickets:read_all`.
- **Audit Requirements:** Log channel intake creation & signature validation failures.
- **Error Handling:** Deduplicate repeated `external_message_id` (`200` idempotent return); reject unverified webhook signatures (`401`).
- **Test Cases:** Idempotent duplicate webhook prevention, unknown org/sender quarantine, Cliq thread reply appending comment instead of duplicate ticket.
- **External Dependencies:** Configured Zoho Cliq/Desk/Mail webhook signatures.
- **Estimated Implementation Complexity:** Medium-High (4–5 days).

#### V2-07. Ticket Merge and Split
- **Business Purpose:** Consolidate duplicate outage reports from dozens of employees into one parent incident, or split multi-issue tickets into separate specialized workstreams (e.g., Hardware vs Access).
- **User Roles:** `l1_support`, `l2_support`, `service_desk_manager`, `it_manager`.
- **Complete Workflow:** Merge: agent selects duplicate tickets -> designates primary parent -> comments/followers copy forward, duplicate tickets move to `closed` (`merged_into_ticket_id` set) with audit history. Split: agent highlights comment/sub-issue -> spawns child ticket with `parent_ticket_id` and independent SLA clock.
- **User Interfaces:** Merge & Split actions inside `TicketsPage` detail modal + visual parent/child link pills.
- **React Components:** `TicketMergeModal`, `TicketSplitModal`, `TicketHierarchyBadge`.
- **Catalyst Data Store Tables & Relationships:** Extend `Tickets` (`parent_ticket_id`, `merged_into_ticket_id`); add `TicketLinks` (`org_id`, `source_ticket_id`, `target_ticket_id`, `link_type: 'duplicate_of'|'split_from'|'blocks'`).
- **REST API Endpoints:** `POST /api/v1/tickets/:id/merge`, `POST /api/v1/tickets/:id/split`, `GET /api/v1/tickets/:id/links`.
- **Required Zoho Integrations:** Catalyst Data Store, optional Zoho Cliq update on primary ticket.
- **Backend Authorization:** `requirePermission('tickets:manage')` with strict tenant check verifying ALL source & target tickets belong to `req.auth.orgId`.
- **Audit Requirements:** Write `TicketHistory` + `AuditLogs` (`ticket.merged`, `ticket.split`) on both source and target tickets.
- **Error Handling:** Reject self-merge (`400`), cross-tenant merge (`403`), or merging an already merged ticket (`409`).
- **Test Cases:** Self-merge blocked, cross-tenant merge blocked, split preserves requester & starts new SLA clock.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Medium (3 days).

#### V2-08. Intelligent Ticket Routing
- **Business Purpose:** Match incoming tickets to the best-suited available engineer based on skills (`EngineerProfiles`), current active load, SLA urgency, and department rules—with optional human confirmation.
- **User Roles:** `service_desk_manager`, `it_manager`, `l1_support`, `l2_support`, `l3_infra`.
- **Complete Workflow:** Ticket created or queued for routing -> engine scores engineers using `skill_match` weight, inverse `utilization_pct`, `availability_status === 'available'`, and VIP/department affinity -> presents ranked top-3 assignee recommendations (`aiService`/rules) or applies auto-assignment if org setting `auto_route_enabled` is active -> updates `Tickets.assignee_id` & notifies engineer.
- **User Interfaces:** Routing Recommendation widget in `TicketsPage` modal + Routing Policy config in `AutomationPage`.
- **React Components:** `SmartAssignWidget`, `RoutingPolicyEditor`.
- **Catalyst Data Store Tables & Relationships:** Reuses `EngineerProfiles`, `Tickets`, `AutomationRules`; adds `RoutingPolicies` (`org_id`, `category`, `required_skill`, `fallback_role`, `auto_assign_enabled`, `max_utilization_pct`).
- **REST API Endpoints:** `GET /api/v1/tickets/:id/routing-suggestions`, `POST /api/v1/tickets/:id/route`, `GET/POST /api/v1/routing/policies`.
- **Required Zoho Integrations:** Catalyst Data Store, `Notifications`, optional Zoho Cliq DM to assigned engineer.
- **Backend Authorization:** Viewing recommendations `tickets:read_all`; applying assignment `tickets:manage`; configuring policies `automation:manage`.
- **Audit Requirements:** Log routing score breakdown and assignee update in `TicketHistory` & `AuditLogs`.
- **Error Handling:** No available engineers returns explicit fallback queue recommendation (`unassigned_escalated`) without crashing.
- **Test Cases:** Overloaded or `offline` engineer ranked below `available` skill-matched engineer; `auto_assign_enabled: false` requires manual click.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Medium (3 days).

#### V2-09. Major Incident Communication Portal
- **Business Purpose:** Give executives, affected employees, and external stakeholders a single live status timeline during P1 outages without flooding engineers with status pings.
- **User Roles:** `it_manager`, `service_desk_manager`, `l3_infra`, `security_admin`, `org_owner` (publish); all org users / subscribers (read).
- **Complete Workflow:** Incident Commander declares Major Incident -> opens Major Incident Communication thread -> publishes structured updates (`Investigating`, `Identified`, `Monitoring`, `Resolved`) linked to affected `Services` -> pushes real-time notifications to subscribed users (`#25`) and optional Zoho Cliq channel.
- **User Interfaces:** Dedicated Status Banner & Communication Timeline (`/app/status-portal` + embedded in `IncidentsPage` & `EmployeePortalPage`).
- **React Components:** `MajorIncidentPortalPage`, `StatusTimelineFeed`, `PublishIncidentUpdateModal`.
- **Catalyst Data Store Tables & Relationships:** `IncidentStatusUpdates` (`org_id`, `incident_id -> Incidents.ROWID`, `service_id`, `phase`, `headline`, `message_body`, `published_by`, `published_at`).
- **REST API Endpoints:** `GET /api/v1/status-portal`, `POST /api/v1/incidents/:id/status-updates`.
- **Required Zoho Integrations:** Catalyst Signals/Notifications, Zoho Cliq channel broadcast.
- **Backend Authorization:** Publishing requires `incidents:major` or `security:manage`; reading scoped to authenticated org members (`org_id`).
- **Audit Requirements:** Log every status update broadcast (`incident.comms_published`) with author & timestamp.
- **Error Handling:** Prevent publishing update on non-major/non-existent incident (`404`/`400`).
- **Test Cases:** L1 support blocked from publishing executive status (`403`), employee sees published update on portal without seeing internal engineering comments.
- **External Dependencies:** Optional Zoho Cliq webhook/channel ID.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-10. Automated Service Request Fulfillment
- **Business Purpose:** Eliminate manual handoffs for standard catalog requests (software provisioning, VPN setup, shared mailbox) by connecting catalog approvals directly to human-approved runbooks.
- **User Roles:** `employee` (requester), `department_manager`/`it_manager` (approver), `system_admin`/`service_desk_manager` (fulfillment reviewer).
- **Complete Workflow:** User requests `ITService` with `fulfillment_runbook_id` -> `ApprovalRecord` created -> once approved, fulfillment queue shows "Ready for Authorized Execution" -> operator confirms human authorization -> executes `Runbook` -> auto-resolves linked ticket & records execution log.
- **User Interfaces:** Catalog Fulfillment Designer (`ServiceCatalogPage` admin modal) + Fulfillment Queue tab in `ApprovalsPage`.
- **React Components:** `CatalogFulfillmentConfig`, `FulfillmentExecutionQueue`.
- **Catalyst Data Store Tables & Relationships:** Extend `Services` (`fulfillment_runbook_id`, `requires_manager_approval`); link `RunbookExecutions` (`ticket_id`, `approval_id`).
- **REST API Endpoints:** `PATCH /api/v1/services/:id/fulfillment`, `POST /api/v1/fulfillment/:ticketId/execute`.
- **Required Zoho Integrations:** Catalyst Functions, Runbook engine, optional Zoho Directory/Books webhook.
- **Backend Authorization:** Execution blocked until approval decision is `'approved'` AND operator holds `runbooks:execute` + passes `authorized_by_human: true`.
- **Audit Requirements:** Log approval reference, runbook ID, executor, and ticket resolution in `AuditLogs`.
- **Error Handling:** Reject unapproved execution (`409 APPROVAL_PENDING`).
- **Test Cases:** Unapproved request cannot trigger runbook (`409`); approved request executes and resolves ticket.
- **External Dependencies:** Runbook targets / directory adapters.
- **Estimated Implementation Complexity:** Medium (3–4 days).

---

### Pillar C: Security and Identity (Modules #11–#15)

#### V2-11. Identity Lifecycle Management
- **Business Purpose:** Track end-to-end Joiner-Mover-Leaver (JML) identity state across local accounts and Zoho Directory (account creation, role transfers, immediate offboarding kill-switch).
- **User Roles:** `org_owner`, `org_admin`, `security_admin`, `system_admin`, `department_manager`, `auditor`.
- **Complete Workflow:** HR/Admin initiates Joiner, Mover (department/role change), or Leaver -> `LifecycleWorkflows` expands into tracked app/directory tasks (`IdentitySyncTasks`) -> security/system admin revokes sessions & deactivates account atomically on offboarding -> sync status verified against Zoho Directory adapter when connected.
- **User Interfaces:** Enhanced Identity & JML Console inside `AccessLifecyclePage` (`/app/access`) with Mover role-diff preview & 1-click Leaver Session Kill-Switch (with confirmation modal).
- **React Components:** `IdentityLifecyclePanel`, `MoverRoleDiffModal`, `OffboardKillSwitchModal`.
- **Catalyst Data Store Tables & Relationships:** Extend `LifecycleWorkflows` (`workflow_type` adds `'transfer'`, `target_role`, `reclaimed_assets_count`); add `IdentitySyncTasks` (`org_id`, `workflow_id`, `target_system`, `action_type`, `status`, `executed_by`, `executed_at`).
- **REST API Endpoints:** `POST /api/v1/identity/jml`, `POST /api/v1/identity/offboard-revoke/:userId`, `GET /api/v1/identity/sync-tasks`.
- **Required Zoho Integrations:** Zoho Directory MCP/API adapter (`ZohoDirectory_update_user_activate`, groups), Catalyst Data Store.
- **Backend Authorization:** `requirePermission('org:manage', 'security:manage', 'access:provision')`; offboarding revoke logs out/deactivates target user (`status = 'deactivated'`) except cannot self-deactivate `org_owner` if sole owner (`409`).
- **Audit Requirements:** Log every identity status change, group removal, and offboarding completion to `AuditLogs`.
- **Error Handling:** Prevent leaving an organization with zero active `org_owner` (`409 LAST_OWNER_PROTECTED`).
- **Test Cases:** Deactivated user's existing JWT immediately returns `401 ACCOUNT_INACTIVE` (already supported in `security.ts`); sole owner cannot be self-locked out.
- **External Dependencies:** Zoho Directory authorization for live directory sync.
- **Estimated Implementation Complexity:** Medium-High (4–5 days).

#### V2-12. MFA Enrollment Tracking
- **Business Purpose:** Give Security Administrators organization-wide visibility into MFA adoption, factor strength, and overdue enforcement deadlines for compliance frameworks (SOC2/ISO27001).
- **User Roles:** `security_admin`, `org_admin`, `org_owner`, `it_manager`, `auditor`, all users (own status).
- **Complete Workflow:** Admin configures org MFA enforcement policy -> system inspects `Users.mfa_enabled` and `MFAEnrollments` -> sends reminder notifications to non-enrolled users before grace deadline -> exports compliance evidence CSV/artifact directly to `AuditEvidence`.
- **User Interfaces:** MFA Posture widget & user table inside `SecurityGovernancePage` (`/app/security`).
- **React Components:** `MfaComplianceCard`, `MfaUserPostureTable`.
- **Catalyst Data Store Tables & Relationships:** `MFAEnrollments` (`org_id`, `user_id -> Users.ROWID`, `method: 'totp'|'webauthn'|'zoho_oneauth'|'none'`, `enrolled_at`, `grace_deadline`, `compliance_state`).
- **REST API Endpoints:** `GET /api/v1/security/mfa-posture`, `POST /api/v1/security/mfa-policy`, `POST /api/v1/security/mfa-remind`.
- **Required Zoho Integrations:** Catalyst Notifications, optional Zoho Directory user MFA status read.
- **Backend Authorization:** Org-wide posture requires `security:manage` or `audit:read`; reminder requires `security:manage`.
- **Audit Requirements:** Log policy updates and compliance snapshots to `AuditLogs`.
- **Error Handling:** Graceful empty-state & zero-division guard (`0` users -> `100%`).
- **Test Cases:** User toggling MFA updates posture percentage; employee cannot query org-wide MFA table (`403`).
- **External Dependencies:** None for app MFA; Zoho Directory/OneAuth for external IdP posture.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-13. Security Policy Acknowledgement
- **Business Purpose:** Distribute Acceptable Use, Incident Response, and Data Handling policies to employees and record cryptographic timestamped acknowledgements for auditors.
- **User Roles:** `security_admin`, `org_admin` (publish campaigns); all org roles (acknowledge); `auditor` (read compliance rates).
- **Complete Workflow:** Security Admin marks a `KnowledgeArticle` (`category: 'policy'`, `status: 'published'`) as mandatory -> creates policy campaign with due date -> employees see pending banner on Self-Service Portal -> click "Read & Acknowledge Policy (vN)" -> recorded in `PolicyAcknowledgements`.
- **User Interfaces:** Employee Portal Policy Banner + Policy Compliance tab in `SecurityGovernancePage` & `KnowledgeBasePage`.
- **React Components:** `PolicyAckBanner`, `PolicyCampaignModal`, `PolicyAckReportTable`.
- **Catalyst Data Store Tables & Relationships:** `PolicyCampaigns` (`org_id`, `article_id -> KnowledgeArticles.ROWID`, `article_version`, `due_date`, `target_scope`), `PolicyAcknowledgements` (`org_id`, `campaign_id`, `user_id`, `article_version`, `acknowledged_at`, `ip_address`).
- **REST API Endpoints:** `GET/POST /api/v1/policies/campaigns`, `POST /api/v1/policies/campaigns/:id/acknowledge`, `GET /api/v1/policies/campaigns/:id/report`.
- **Required Zoho Integrations:** Catalyst Notifications, optional Zoho WorkDrive link.
- **Backend Authorization:** Creating campaign requires `security:manage` or `kb:manage`; acknowledging restricted to own `userId`; reports `security:manage` / `audit:read`.
- **Audit Requirements:** Immutable timestamp + `article_version` logged to `AuditLogs` on every acknowledgement.
- **Error Handling:** Prevent duplicate double-acknowledgement for same campaign version (`200` idempotent return).
- **Test Cases:** Re-publishing policy at `v2` flags users who only acknowledged `v1`; auditor views completion stats read-only.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-14. Device Compliance Center
- **Business Purpose:** Continuously evaluate managed devices against baseline security rules (encryption enabled, OS patch currency, EDR active, screen lock) and gate high-risk access when non-compliant.
- **User Roles:** `security_admin`, `asset_manager`, `system_admin`, `it_manager`, `auditor`.
- **Complete Workflow:** Define compliance policy rules -> evaluate `EndpointTelemetry` (#1) + `MFAEnrollments` (#12) -> mark devices `compliant` / `non_compliant` -> block JIT PAM or raise `SecurityException` request (#15) when failing critical controls -> notify device owner with self-remediation steps.
- **User Interfaces:** Device Compliance tab in `SecurityGovernancePage` / `EndpointCenterPage` showing failing controls breakdown.
- **React Components:** `DeviceCompliancePage`, `ComplianceRuleBuilder`, `NonCompliantDeviceList`.
- **Catalyst Data Store Tables & Relationships:** `CompliancePolicies` (`org_id`, `name`, `require_encryption`, `min_os_version`, `max_checkin_age_hours`, `require_edr`), `DeviceComplianceStatus` (`org_id`, `asset_id -> Assets.ROWID`, `policy_id`, `status`, `failed_checks_json`, `evaluated_at`).
- **REST API Endpoints:** `GET/POST /api/v1/compliance/policies`, `POST /api/v1/compliance/evaluate`, `GET /api/v1/compliance/devices`.
- **Required Zoho Integrations:** Catalyst Cron (periodic evaluation), Zoho Assist remediation handoff.
- **Backend Authorization:** `requirePermission('security:manage', 'assets:manage')`; `audit:read` for auditors.
- **Audit Requirements:** Log compliance state transitions (`device.non_compliant`, `device.compliant`) to `AuditLogs`.
- **Error Handling:** Devices with missing telemetry labeled `unknown` (never falsely marked `compliant`!).
- **Test Cases:** Unencrypted disk flips device to `non_compliant`; missing telemetry stays `unknown`.
- **External Dependencies:** Endpoint telemetry collector (#1).
- **Estimated Implementation Complexity:** Medium (3–4 days).

#### V2-15. Security Exception Management
- **Business Purpose:** Replace informal email waivers for unpatched CVEs or non-compliant devices with time-bound, risk-accepted exceptions requiring dual sign-off and automatic expiration.
- **User Roles:** `system_admin`, `network_admin`, `asset_manager` (requester); `security_admin` + `it_manager` (approver); `auditor` (review).
- **Complete Workflow:** Engineer requests temporary exception referencing `vulnerability_id` or `asset_id`, compensating controls, and expiry date (<= 90 days) -> `security_admin` approves/rejects (self-approval blocked) -> Catalyst Cron expires exceptions automatically past `expires_at` and reopens remediation alert.
- **User Interfaces:** Exceptions Tab inside `SecurityGovernancePage` with countdown-to-expiry badges & compensating control details.
- **React Components:** `SecurityExceptionsTab`, `ExceptionRequestModal`, `ExceptionApprovalCard`.
- **Catalyst Data Store Tables & Relationships:** `SecurityExceptions` (`org_id`, `target_type`, `target_id`, `requester_id`, `risk_summary`, `compensating_controls`, `expires_at`, `status: 'pending'|'approved'|'rejected'|'expired'`, `approved_by`).
- **REST API Endpoints:** `GET/POST /api/v1/security/exceptions`, `POST /api/v1/security/exceptions/:id/decide`.
- **Required Zoho Integrations:** Catalyst Cron (`itdesk_cron` checks `expires_at < nowIso`), `AuditEvidence`.
- **Backend Authorization:** Approve requires `security:manage` AND `requester_id !== auth.userId` (no self-approval).
- **Audit Requirements:** Log exception request, approval, rejection, and auto-expiration to `AuditLogs`.
- **Error Handling:** Reject expiry > 90 days or past date (`400 INVALID_EXPIRY`); block self-approval (`403 SELF_APPROVAL_DENIED`).
- **Test Cases:** Self-approval blocked `403`; expired exception transitions cleanly to `expired` in evaluation job.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Medium (3 days).

---

### Pillar D: Business Operations (Modules #16–#20)

#### V2-16. IT Project Management
- **Business Purpose:** Plan and track multi-week IT initiatives (datacenter migrations, SSO rollouts, office expansions) linking milestones, tasks, change requests, and allocated budgets.
- **User Roles:** `it_manager`, `org_admin`, `org_owner`, `l3_infra`, `system_admin`, `network_admin`, `procurement_manager`, `auditor`.
- **Complete Workflow:** Manager creates `ITProject` with budget & target dates -> adds tasks assigned to engineers -> links `ChangeRequests` and `PurchaseRequests` -> tracks % completion and RAG (`green`/`amber`/`red`) status.
- **User Interfaces:** IT Projects Workspace (`/app/projects`) with Bootstrap cards, milestone timeline, and task checklist.
- **React Components:** `ITProjectsPage`, `ProjectCreateModal`, `ProjectTasksDrawer`, `RagStatusBadge`.
- **Catalyst Data Store Tables & Relationships:** `ITProjects` (`org_id`, `project_code`, `title`, `owner_id`, `budget_id -> ITBudgets.ROWID`, `start_date`, `target_end_date`, `rag_status`, `status`), `ProjectTasks` (`org_id`, `project_id -> ITProjects.ROWID`, `title`, `assignee_id`, `linked_change_id`, `due_date`, `status`).
- **REST API Endpoints:** `GET/POST /api/v1/projects`, `GET/PATCH /api/v1/projects/:id`, `POST/PATCH /api/v1/projects/:id/tasks`.
- **Required Zoho Integrations:** Optional Zoho Projects adapter sync, Zoho Cliq milestone updates.
- **Backend Authorization:** Create/manage `org:manage`, `changes:approve`, or `budgets:manage`; read `analytics:read` / `tickets:read_all`.
- **Audit Requirements:** Log project creation, RAG escalation, and closure in `AuditLogs`.
- **Error Handling:** Validate `target_end_date >= start_date` (`400`).
- **Test Cases:** Task completion recalculates project progress %; cross-tenant project access returns `403`.
- **External Dependencies:** Optional Zoho Projects integration.
- **Estimated Implementation Complexity:** Medium (4 days).

#### V2-17. IT Budget Forecasting
- **Business Purpose:** Project next-quarter and next-year IT spend by combining active `ITBudgets`, planned hardware EOL replacements, license growth trends, and infrastructure capacity triggers.
- **User Roles:** `org_owner`, `org_admin`, `it_manager`, `procurement_manager`, `asset_manager`, `auditor` (read-only).
- **Complete Workflow:** System aggregates actual hardware/software/PR spend + EOL replacement pipeline (`AssetLifecycleIntelligence`) + pending `PurchaseRequests` -> allows manager to model "baseline" vs "growth scenario" headcount multiplier -> explicitly marks projected figures as forecasts/estimates.
- **User Interfaces:** Forecasting tab inside `WorkforceBudgetPage` (`/app/workforce`) with quarterly breakdown table and scenario controls.
- **React Components:** `BudgetForecastPanel`, `QuarterlySpendTable`, `ForecastAssumptionsForm`.
- **Catalyst Data Store Tables & Relationships:** `BudgetForecasts` (`org_id`, `fiscal_year`, `quarter`, `category`, `baseline_committed`, `projected_eol_spend`, `projected_growth_spend`, `assumptions_json`, `is_forecast: true`).
- **REST API Endpoints:** `GET /api/v1/budgets/forecast`, `POST /api/v1/budgets/forecast/generate`.
- **Required Zoho Integrations:** Optional Zoho Books / Analytics export.
- **Backend Authorization:** `requirePermission('analytics:read')` to view; `requirePermission('budgets:manage')` to save forecast scenarios.
- **Audit Requirements:** Log saved forecast assumptions to `AuditLogs`.
- **Error Handling:** Clear `is_forecast: true` / "Estimated Projection" labeling per Quality Requirement #8.
- **Test Cases:** 3-year-old assets flow accurately into `projected_eol_spend`; unauthorized roles blocked (`403`).
- **External Dependencies:** None (uses Catalyst Data Store records).
- **Estimated Implementation Complexity:** Medium (3 days).

#### V2-18. Vendor SLA Monitoring
- **Business Purpose:** Hold external vendors and service providers accountable to contracted response and resolution SLAs across vendor-assigned tickets and third-party outages.
- **User Roles:** `procurement_manager`, `it_manager`, `service_desk_manager`, `org_admin`, `external_vendor` (own assigned metrics), `auditor`.
- **Complete Workflow:** Contract defines SLA response/resolution targets on `Contracts` -> vendor tickets/outages tagged with `vendor_id` -> engine tracks vendor response latency vs contract SLA -> computes monthly vendor SLA compliance %, penalty credits eligibility, and updates `Vendors.performance_score`.
- **User Interfaces:** Vendor SLA Scorecard tab inside `VendorsContractsPage` (`/app/vendors`).
- **React Components:** `VendorSlaScorecard`, `VendorIncidentLogModal`.
- **Catalyst Data Store Tables & Relationships:** `VendorSLARecords` (`org_id`, `vendor_id -> Vendors.ROWID`, `contract_id -> Contracts.ROWID`, `ticket_id`, `target_minutes`, `actual_minutes`, `breached`, `recorded_at`).
- **REST API Endpoints:** `GET /api/v1/vendors/:id/sla-report`, `POST /api/v1/vendors/:id/sla-events`.
- **Required Zoho Integrations:** Catalyst Data Store, optional Zoho Books vendor credit alert.
- **Backend Authorization:** `requirePermission('vendors:manage', 'analytics:read')`; `external_vendor` restricted to own vendor scope.
- **Audit Requirements:** Log SLA breach confirmations and performance score recalculations.
- **Error Handling:** Prevent logging SLA event for mismatched org/vendor (`403`/`404`).
- **Test Cases:** Breached vendor event decreases compliance %; vendor cannot read rival vendor scores.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-19. Service Availability Reporting
- **Business Purpose:** Compute authoritative monthly/quarterly business service availability percentages (e.g., 99.95% vs SLA 99.9%), MTBF, and MTTR from real incident & maintenance windows.
- **User Roles:** `it_manager`, `service_desk_manager`, `l3_infra`, `org_owner`, `auditor`, all employees (summary status).
- **Complete Workflow:** `Incidents` and `MaintenanceSchedules` record service downtime windows (`downtime_start`, `downtime_end`, `is_planned`) -> reporting service calculates availability `% = (total_period_minutes - unplanned_downtime) / total_period_minutes * 100` -> exposes SLA compliance table & CSV export.
- **User Interfaces:** Service Availability tab in `AnalyticsPage` (`/app/analytics`) + public org status summary.
- **React Components:** `ServiceAvailabilityReport`, `UptimePeriodTable`.
- **Catalyst Data Store Tables & Relationships:** `ServiceDowntimeWindows` (`org_id`, `service_id -> Services.ROWID`, `incident_id`, `maintenance_id`, `started_at`, `ended_at`, `is_planned`, `duration_minutes`).
- **REST API Endpoints:** `GET /api/v1/analytics/availability`, `POST /api/v1/services/:id/downtime`.
- **Required Zoho Integrations:** Catalyst Data Store, optional Zoho Analytics export.
- **Backend Authorization:** View `analytics:read`; record downtime `incidents:major` or `servers:manage`.
- **Audit Requirements:** Audit every downtime window edit (`service.downtime_recorded`) because it impacts executive SLA reporting.
- **Error Handling:** Enforce `ended_at >= started_at`; planned maintenance separated from unplanned outage minutes.
- **Test Cases:** Exact availability math verified (43.2m unplanned downtime in 30-day 43,200m window = `99.90%`).
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Medium (3 days).

#### V2-20. IT Knowledge Certification
- **Business Purpose:** Prevent stale SOPs and verify that support engineers have read and passed validation checks on critical runbooks and troubleshooting guides.
- **User Roles:** `service_desk_manager`, `it_manager`, `l1_support`, `l2_support`, `l3_infra`, `security_admin`.
- **Complete Workflow:** Manager marks KB article as certification-required (`review_interval_days: 90`) -> notifies engineers -> engineer completes knowledge verification / peer review -> records `KnowledgeCertifications` -> highlights expiring/stale KB articles needing author re-certification.
- **User Interfaces:** Certification badges & "Verify Freshness / Certify" modal in `KnowledgeBasePage` (`/app/kb`).
- **React Components:** `KbCertificationBadge`, `KbReviewCycleModal`, `EngineerKbCertMatrix`.
- **Catalyst Data Store Tables & Relationships:** Extend `KnowledgeArticles` (`next_review_at`, `requires_certification`); add `KnowledgeCertifications` (`org_id`, `article_id`, `user_id`, `article_version`, `status: 'certified'|'expired'`, `certified_at`, `expires_at`).
- **REST API Endpoints:** `POST /api/v1/kb/:id/certify`, `GET /api/v1/kb/stale`, `GET /api/v1/kb/certifications`.
- **Required Zoho Integrations:** Catalyst Cron (flags expired KB reviews), `Notifications`.
- **Backend Authorization:** Reading KB `kb:read`; scheduling/approving review cycle `kb:manage`.
- **Audit Requirements:** Log article re-verification & engineer certification in `AuditLogs`.
- **Error Handling:** Prevent certifying `draft`/`archived` articles (`400 ARTICLE_NOT_PUBLISHED`).
- **Test Cases:** Draft article certification rejected; expired `next_review_at` surfaces in `/kb/stale`.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

---

### Pillar E: Employee Experience (Modules #21–#25)

#### V2-21. Employee IT Timeline
- **Business Purpose:** Give every employee (and authorized support agents) a single chronological view of all hardware assigned, access provisioned, tickets submitted, appointments booked, and loaners held.
- **User Roles:** `employee` (own timeline only), `l1_support`, `l2_support`, `service_desk_manager`, `asset_manager`, `it_manager`.
- **Complete Workflow:** Backend aggregates records across `Tickets`, `Assets`, `AccessRequests`, `SupportAppointments`, `EquipmentReservations`, and `LifecycleWorkflows` filtered strictly by target `userId` within `org_id` -> sorts chronologically -> returns unified timeline stream.
- **User Interfaces:** "My IT Timeline" view in `EmployeePortalPage` (`/app/portal`) + Employee Lookup tab inside `UsersRolesPage` / `TicketsPage` for support staff.
- **React Components:** `EmployeeTimelineFeed`, `TimelineEventCard`.
- **Catalyst Data Store Tables & Relationships:** Zero new primary tables (pure aggregation over `Tickets`, `Assets`, `AccessRequests`, `SupportAppointments`, `EquipmentReservations`, `LifecycleWorkflows`).
- **REST API Endpoints:** `GET /api/v1/employees/me/timeline`, `GET /api/v1/employees/:userId/timeline`.
- **Required Zoho Integrations:** Catalyst Data Store.
- **Backend Authorization:** `/employees/me/timeline` accessible to any active org user for `auth.userId`; `/employees/:userId/timeline` requires `tickets:read_all` or `assets:read` (employees CANNOT view peers' timelines!).
- **Audit Requirements:** Log staff viewing another employee's timeline (`employee.timeline_viewed`).
- **Error Handling:** Cross-user access by `employee` role returns `403 FORBIDDEN`.
- **Test Cases:** Employee A cannot call `/employees/:userB/timeline` (`403`); internal engineering comments stripped from employee timeline events.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (2 days).

#### V2-22. Smart Self-Service Recommendations
- **Business Purpose:** Deflect repetitive L1 tickets by surfacing context-aware troubleshooting guides and pre-filled service requests tailored to the employee's device type, recent tickets, and department.
- **User Roles:** `employee`, `department_manager`, `l1_support`.
- **Complete Workflow:** On Self-Service Portal load, engine inspects user's assigned `Assets` (e.g., `macOS` vs `Windows`), open incidents in user's `location_id`/`department_id`, and top-voted `KnowledgeArticles` -> renders 3–5 personalized quick-fix cards & one-click request shortcuts.
- **User Interfaces:** "Recommended for You" card strip on `EmployeePortalPage` (`/app/portal`).
- **React Components:** `SmartRecommendationsStrip`, `QuickFixCard`.
- **Catalyst Data Store Tables & Relationships:** Optional `RecommendationInteractions` (`org_id`, `user_id`, `article_id`, `service_id`, `action: 'clicked'|'deflected'`, `created_at`) to measure ticket deflection cleanly.
- **REST API Endpoints:** `GET /api/v1/portal/recommendations`, `POST /api/v1/portal/recommendations/feedback`.
- **Required Zoho Integrations:** Catalyst Data Store, `aiService`.
- **Backend Authorization:** Scoped to `req.auth.userId` and `req.auth.orgId`; never exposes other users' private tickets or admin KB drafts.
- **Audit Requirements:** Track deflection interaction counts anonymously/per-org for EXS & KB KPIs.
- **Error Handling:** Fallback cleanly to general top-helpful published KB articles when user has no assigned assets.
- **Test Cases:** Draft/archived KB articles never leak into employee recommendations; asset OS mismatch doesn't crash when unassigned.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-23. IT Support Feedback and Surveys
- **Business Purpose:** Expand single-star ticket CSAT into structured multi-dimension experience surveys (speed, communication clarity, resolution completeness, onboarding satisfaction) driving measurable EXS improvements.
- **User Roles:** `employee`, `department_manager` (respondents); `service_desk_manager`, `it_manager`, `org_owner`, `auditor` (analytics).
- **Complete Workflow:** Triggered upon ticket resolution or onboarding completion -> presents 3 concise rating criteria + comment -> saves `SurveyResponses` -> recalculates department/service EXS breakdowns -> alerts manager if score <= 2 (`detractor_alert`).
- **User Interfaces:** Post-Resolution Survey Modal in `TicketsPage`/`EmployeePortalPage` + Survey Analytics panel in `AnalyticsPage`.
- **React Components:** `StructuredSurveyModal`, `SurveyBreakdownCard`.
- **Catalyst Data Store Tables & Relationships:** `SurveyResponses` (`org_id`, `entity_type: 'ticket'|'onboarding'|'appointment'`, `entity_id`, `respondent_id`, `speed_rating`, `clarity_rating`, `overall_rating`, `comment`, `submitted_at`).
- **REST API Endpoints:** `POST /api/v1/surveys`, `GET /api/v1/analytics/surveys`.
- **Required Zoho Integrations:** `Notifications`, optional Zoho Cliq detractor alert.
- **Backend Authorization:** Only entity requester/participant may submit a survey; analytics requires `analytics:read`.
- **Audit Requirements:** Log detractor alerts and duplicate-submission blocks.
- **Error Handling:** One survey per `(entity_type, entity_id, respondent_id)` (`409` or idempotent update).
- **Test Cases:** Non-requester blocked (`403`), detractor `overall_rating <= 2` triggers manager notification.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-24. Mobile Technician Workspace
- **Business Purpose:** Equip onsite deskside and datacenter engineers on phones/tablets (`375px`–`768px`) with a thumb-friendly queue, quick asset lookup, camera/barcode tag search, offline-tolerant note drafting, and one-tap status updates.
- **User Roles:** `l1_support`, `l2_support`, `l3_infra`, `network_admin`, `system_admin`, `asset_manager`.
- **Complete Workflow:** Engineer opens `/app/mobile-tech` -> filters "My Assigned Open Tickets" -> taps ticket card -> logs quick onsite work note, attaches photo to Catalyst Stratus, scans/types asset tag to check warranty/owner, or updates status to `resolved`.
- **User Interfaces:** Bootstrap 5 card-stack mobile-first workspace (`/app/mobile-tech`) with large touch targets (`>=44px`), sticky bottom action bar, and `0px` horizontal overflow.
- **React Components:** `MobileTechWorkspacePage`, `MobileTicketCard`, `QuickAssetScannerInput`.
- **Catalyst Data Store Tables & Relationships:** Uses `Tickets`, `TicketComments`, `TicketAttachments`, `Assets` (zero duplicate tables).
- **REST API Endpoints:** Uses existing `/tickets`, `/tickets/:id/comments`, `/tickets/:id/attachments`, `/assets` with optional `?assigned_to=me` filter parameter.
- **Required Zoho Integrations:** Catalyst Stratus (photo upload), Zoho Assist quick launch.
- **Backend Authorization:** `requirePermission('tickets:manage', 'assets:read')`; enforces existing ticket/asset RBAC.
- **Audit Requirements:** Standard ticket status/comment/Stratus upload audit trail.
- **Error Handling:** Handle large mobile camera photos cleanly via MIME/size validation (`<=5MB`) with clear user alert.
- **Test Cases:** Responsive `375x812` viewport check (`scrollWidth <= innerWidth`), `?assigned_to=me` filter accuracy, Stratus image upload.
- **External Dependencies:** Browser `MediaDevices` / file capture input (`accept="image/*" capture="environment"`).
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-25. IT Service Status Subscriptions
- **Business Purpose:** Allow employees and managers to subscribe to specific business services (VPN, Email, ERP, SSO) so they automatically receive outage and scheduled maintenance alerts.
- **User Roles:** All authenticated org roles.
- **Complete Workflow:** User opens Service Catalog or Status Portal -> toggles "Subscribe to Alerts" on a service -> stores `ServiceSubscriptions` -> whenever a Major Incident status update (#9) or Maintenance window affects `service_id`, notification engine targets subscribed users.
- **User Interfaces:** Subscribe toggle buttons on `ServiceCatalogPage` & `MajorIncidentPortalPage`.
- **React Components:** `ServiceSubscriptionButton`, `MySubscriptionsPanel`.
- **Catalyst Data Store Tables & Relationships:** `ServiceSubscriptions` (`org_id`, `service_id -> Services.ROWID`, `user_id`, `channel: 'in_app'|'email'|'cliq'`, `is_active`).
- **REST API Endpoints:** `GET /api/v1/services/subscriptions`, `POST /api/v1/services/:id/subscribe`, `DELETE /api/v1/services/:id/subscribe`.
- **Required Zoho Integrations:** Catalyst Notifications, optional Zoho Cliq / Catalyst Mail.
- **Backend Authorization:** Any authenticated user can manage only their own subscriptions (`user_id === auth.userId`) within `org_id`.
- **Audit Requirements:** Log subscription fanout events on Major Incident broadcasts.
- **Error Handling:** Prevent subscribing to another tenant's `service_id` (`403`).
- **Test Cases:** Fanout notifies only active subscribers of affected `service_id`, cross-tenant `service_id` rejected `403`.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low (2 days).

---

### Pillar F: Differentiating Capabilities (Modules #26–#30)

#### V2-26. IT Troubleshooting Lab
- **Business Purpose:** Give L2/L3 support engineers a structured, non-destructive hypothesis & experiment logbook to isolate elusive root causes and validate workarounds before turning them into live Runbooks or KB SOPs.
- **User Roles:** `l2_support`, `l3_infra`, `network_admin`, `system_admin`, `security_admin`, `it_manager`.
- **Complete Workflow:** Engineer creates Lab session linked to `ProblemRecord` or `Ticket` -> records hypothesis, diagnostic checklist, observed command outputs, and conclusion -> explicitly marks session as `"Lab Sandbox (Does Not Mutate Production CIs)"` -> promotes validated fix into a `KnownError` or `draft` `KnowledgeArticle` (requires human review).
- **User Interfaces:** Troubleshooting Lab Workspace (`/app/lab`) with hypothesis cards, experiment steps log, and "Promote to KB Draft" button.
- **React Components:** `TroubleshootingLabPage`, `LabSessionEditor`, `PromoteToDraftModal`.
- **Catalyst Data Store Tables & Relationships:** `DiagnosticLabs` (`org_id`, `linked_problem_id`, `linked_ticket_id`, `title`, `hypothesis`, `steps_observed_json`, `conclusion`, `author_id`, `status: 'open'|'validated'|'archived'`, `is_sandbox: true`).
- **REST API Endpoints:** `GET/POST /api/v1/lab/sessions`, `PATCH /api/v1/lab/sessions/:id`, `POST /api/v1/lab/sessions/:id/promote-kb`.
- **Required Zoho Integrations:** Catalyst Data Store, `aiService` Copilot assistance.
- **Backend Authorization:** `requirePermission('problems:manage', 'tickets:manage')`; `promote-kb` requires `kb:manage` and ALWAYS saves KB with `status: 'draft'`.
- **Audit Requirements:** Log lab creation and draft KB promotion in `AuditLogs`.
- **Error Handling:** Clear `is_sandbox: true` badge; reject promoting empty conclusion (`400`).
- **Test Cases:** Promoted KB always starts as `draft`, employee blocked `403`.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (3 days).

#### V2-27. IT Knowledge Graph
- **Business Purpose:** Visualize and query multi-hop connections between symptoms, business services, infrastructure CIs, recurring problems, known errors, and resolution articles so teams solve complex outages faster.
- **User Roles:** `l2_support`, `l3_infra`, `network_admin`, `system_admin`, `security_admin`, `service_desk_manager`, `it_manager`.
- **Complete Workflow:** Indexer links `CMDBRelationships`, `Tickets` (`service_id`, `asset_id`, `category`), `Problems`, `KnownErrors`, and `KnowledgeArticles` into typed graph edges (`KnowledgeGraphEdges`) -> user searches symptom or CI node -> renders interactive neighborhood explorer + ranked solution paths.
- **User Interfaces:** Interactive Knowledge Graph Explorer (`/app/knowledge-graph`) alongside CMDB with node-type filters & neighbor detail panel.
- **React Components:** `KnowledgeGraphPage`, `GraphExplorerCanvas`, `GraphPathInspector`.
- **Catalyst Data Store Tables & Relationships:** `KnowledgeGraphEdges` (`org_id`, `from_type`, `from_id`, `from_label`, `edge_type`, `to_type`, `to_id`, `to_label`, `weight`).
- **REST API Endpoints:** `GET /api/v1/knowledge-graph/query?q=...`, `POST /api/v1/knowledge-graph/rebuild`, `GET /api/v1/knowledge-graph/node/:id`.
- **Required Zoho Integrations:** Catalyst Data Store.
- **Backend Authorization:** `requirePermission('tickets:read_all', 'kb:read')` for query; `requirePermission('cmdb:manage', 'kb:manage')` for index rebuild; tenant-scoped `org_id`.
- **Audit Requirements:** Log manual graph rebuilds (`knowledge_graph.rebuilt`).
- **Error Handling:** Depth limit (`<= 4` hops) prevents circular graph infinite loops.
- **Test Cases:** Cycle-safe BFS traversal, tenant isolation on edges, query returns linked KnownError + KB article for degraded service CI.
- **External Dependencies:** Optional visualization layout library (lightweight SVG/HTML graph renderer without heavy dependencies).
- **Estimated Implementation Complexity:** Medium-High (4–5 days).

#### V2-28. IT Service Simulator
- **Business Purpose:** Let architects and CAB reviewers run safe "what-if" failure and traffic-spike simulations against the real CMDB graph before approving risky changes—strictly flagged as **Simulated** so live metrics are never polluted.
- **User Roles:** `l3_infra`, `it_manager`, `service_desk_manager`, `system_admin`, `network_admin`, `org_owner`.
- **Complete Workflow:** User picks target CI(s) + failure scenario (`node_offline`, `latency_2x`, `traffic_spike_3x`) -> simulator traverses `CMDBRelationships` + `CapacityMetrics` + SLA targets -> computes simulated impacted services, estimated SLA breach exposure, and affected employee count -> stores immutable `SimulationRuns` with **`is_simulation: true`** -> NEVER writes to live `Tickets`, `Incidents`, or `MonitoringEvents`.
- **User Interfaces:** Service Simulator (`/app/simulator`) with prominent amber `"SIMULATION MODE — NO LIVE DATA AFFECTED"` banner and scenario comparison cards.
- **React Components:** `ServiceSimulatorPage`, `SimulationConfigForm`, `SimulationImpactReport`, `SimulationBanner`.
- **Catalyst Data Store Tables & Relationships:** `SimulationRuns` (`org_id`, `scenario_type`, `target_ci_id`, `parameters_json`, `simulated_blast_radius`, `simulated_affected_services_json`, `simulated_sla_risk_count`, `is_simulation: true`, `run_by`, `CREATEDTIME`).
- **REST API Endpoints:** `GET /api/v1/simulator/runs`, `POST /api/v1/simulator/run`.
- **Required Zoho Integrations:** Catalyst Data Store (read-only over CMDB/Services).
- **Backend Authorization:** `requirePermission('cmdb:manage', 'changes:create', 'analytics:read')`.
- **Audit Requirements:** Log `simulator.run_executed` (`is_simulation: true` in details).
- **Error Handling:** Enforces Quality Requirement #8: simulation responses explicitly return `is_simulation: true` and `data_classification: 'simulated'` and cannot mutate live service/server status.
- **Test Cases:** Simulation updates zero rows in `Services`/`Servers`/`Tickets`; response includes `is_simulation: true`; cross-tenant CI blocked `403`.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Medium (3–4 days).

#### V2-29. Resolution Quality Scoring
- **Business Purpose:** Measure resolution thoroughness (beyond speed alone) by scoring closed tickets on RCA/work-note documentation, KB/Known-Error linkage, SLA adherence, zero reopenings, and employee CSAT.
- **User Roles:** `service_desk_manager`, `it_manager`, `l1_support`, `l2_support`, `l3_infra`, `auditor`.
- **Complete Workflow:** When a ticket enters `resolved`/`closed` -> evaluator scores 5 transparent rubric criteria (0–100) + highlights missing documentation (e.g., "No resolution note or KB attached") -> aggregates per-engineer and per-category quality trends cleanly separated from raw volume.
- **User Interfaces:** Resolution Quality tab in `AnalyticsPage` (`/app/analytics`) + Quality Rubric badge in `TicketsPage` resolved ticket modal.
- **React Components:** `ResolutionQualityPanel`, `QualityRubricBreakdown`.
- **Catalyst Data Store Tables & Relationships:** `ResolutionQualityScores` (`org_id`, `ticket_id -> Tickets.ROWID`, `assignee_id`, `score`, `rubric_json`, `has_kb_link`, `reopen_count`, `evaluated_at`).
- **REST API Endpoints:** `GET /api/v1/analytics/resolution-quality`, `POST /api/v1/tickets/:id/evaluate-quality`.
- **Required Zoho Integrations:** Catalyst Data Store.
- **Backend Authorization:** `requirePermission('analytics:read')` for reports; `tickets:manage` to trigger manual re-evaluation.
- **Audit Requirements:** Rubric criteria logged transparently so managers describe process facts, not blame people.
- **Error Handling:** Open/unresolved tickets return `400 NOT_RESOLVED`; string numbers from ZCQL safely coerced.
- **Test Cases:** Ticket with detailed engineering comment + CSAT 5 + SLA met scores higher than silent instant-closed ticket.
- **External Dependencies:** None.
- **Estimated Implementation Complexity:** Low-Medium (2–3 days).

#### V2-30. IT Operations Digital Twin
- **Business Purpose:** Combine live Catalyst inventory (`Servers`, `NetworkDevices`, `Services`, `CMDBRelationships`), active telemetry (`MonitoringEvents`, `Drift` #3, `Capacity` #5), and optional simulation overlays (#28) into a live operational twin of the enterprise IT estate.
- **User Roles:** `org_owner`, `org_admin`, `it_manager`, `l3_infra`, `system_admin`, `network_admin`, `security_admin`, `service_desk_manager`.
- **Complete Workflow:** Digital Twin endpoint builds a unified topology & state snapshot separating **`live_operational_nodes`** (sourced strictly from Catalyst Data Store + real connected Zoho adapters) from optional **`simulated_overlay`** layers (#28) -> displays live health pulses, drift/CVE overlays, capacity warnings, and one-click drill-down into tickets/changes/runbooks.
- **User Interfaces:** Digital Twin Canvas (`/app/digital-twin`) with explicit toggle (`Live Operational Telemetry` vs `Simulation What-If Overlay`) and live-vs-simulated data provenance legend.
- **React Components:** `DigitalTwinPage`, `TwinTopologyView`, `TwinLayerToggle`, `NodeTelemetryInspector`.
- **Catalyst Data Store Tables & Relationships:** `DigitalTwinSnapshots` (`org_id`, `snapshot_name`, `live_state_json`, `health_summary_json`, `created_by`, `CREATEDTIME`); reads `Servers`, `NetworkDevices`, `Services`, `CMDBRelationships`, `MonitoringEvents`, `ConfigDriftEvents`, `Vulnerabilities`, `CapacityForecasts`.
- **REST API Endpoints:** `GET /api/v1/digital-twin/state`, `POST /api/v1/digital-twin/snapshots`, `POST /api/v1/digital-twin/simulate-overlay`.
- **Required Zoho Integrations:** Catalyst Data Store + Signal/Event feeds + authorized Zoho Cliq / Assist / Directory health status.
- **Backend Authorization:** `requirePermission('analytics:read', 'cmdb:manage')`; snapshot capture requires `cmdb:manage` or `org:manage`.
- **Audit Requirements:** Log snapshot creation and simulation overlay executions to `AuditLogs`.
- **Error Handling:** Strict Quality Requirement #7 & #8 enforcement: real live state never injects synthetic green metrics when adapters/telemetry are missing (`status: 'not_configured'` / `'unknown'`).
- **Test Cases:** Live state omits simulated nodes unless overlay explicitly requested; overlay results clearly tagged `is_simulation: true`; cross-tenant isolation enforced.
- **External Dependencies:** Real monitoring webhooks / Zoho integrations for automated live telemetry.
- **Estimated Implementation Complexity:** High (5–7 days).

---

## 5. Updated Architecture (Bootstrap 5 + Zoho Catalyst)

1. **Frontend (`client/`):**
   - **React 19 + TypeScript + Vite + Bootstrap 5** (`bootstrap/dist/css/bootstrap.min.css` harmonized with `tokens.css` & `global.css`).
   - Responsive Bootstrap Navbar on public SaaS site, responsive fluid containers/grids/tables across all `375px` mobile, `768px` tablet, and `1440px` desktop viewports.
   - Authentication flows: Email/Password + MFA, Google OAuth Sign-In with auto-routing (`registered -> workspace`, `unregistered -> /register` prefilled), and 3-step Database-Verified 6-Digit Email OTP Password Reset (`Send OTP -> Verify 6-Digit OTP -> Change Password`).
2. **Backend (`functions/itdesk_api/` & `functions/itdesk_cron/`):**
   - Express Advanced I/O function using `X-ITDesk-Auth` / `Authorization: Bearer`, scrypt password hashing, HMAC session tokens, Zod validation, Zoho Catalyst Data Store (`CatalystDataStore`), Catalyst Stratus, Catalyst Mail (`app.email().sendMail(...)` when `CATALYST_MAIL_FROM` is configured), and Catalyst Cron + Scheduler/Signals for V2 background jobs (drift checks, capacity forecasts, security exception expiry, SLA evaluation).

---

## 6. Updated Database Schema (Net-New V2 Tables & Column Extensions)

- **Column Extensions to Existing Tables:**
  - `Tickets`: `intake_channel`, `external_thread_ref`, `parent_ticket_id`, `merged_into_ticket_id`
  - `Services`: `fulfillment_runbook_id`, `requires_manager_approval`
  - `LifecycleWorkflows`: `target_role`, `reclaimed_assets_count`
  - `KnowledgeArticles`: `next_review_at`, `requires_certification`
- **Proposed Net-New V2 Tables (23 Tables — all `org_id` indexed):**
  `EndpointTelemetry`, `PatchCampaigns`, `PatchTargets`, `ConfigBaselines`, `ConfigDriftEvents`, `BackupJobs`, `RecoveryDrills`, `CapacityMetrics`, `CapacityForecasts`, `OmnichannelReceipts`, `TicketLinks`, `RoutingPolicies`, `IncidentStatusUpdates`, `IdentitySyncTasks`, `MFAEnrollments`, `PolicyCampaigns`, `PolicyAcknowledgements`, `CompliancePolicies`, `DeviceComplianceStatus`, `SecurityExceptions`, `ITProjects`, `ProjectTasks`, `BudgetForecasts`, `VendorSLARecords`, `ServiceDowntimeWindows`, `KnowledgeCertifications`, `RecommendationInteractions`, `SurveyResponses`, `ServiceSubscriptions`, `DiagnosticLabs`, `KnowledgeGraphEdges`, `SimulationRuns`, `ResolutionQualityScores`, `DigitalTwinSnapshots`.

---

## 7. Implementation Phases & Complexity Estimate

| Phase | Included V2 Modules | Duration / Effort | Primary Value |
| :--- | :--- | :--- | :--- |
| **Phase 0 (Completed Now)** | Bootstrap 5 + Responsive UI + Upgraded Landing Page + Google OAuth Login Routing + 6-Digit OTP Forgot Password + PRD V2 | Implemented & Verified | Modern responsive SaaS UX, secure Gmail routing, OTP password recovery |
| **Phase 1: Service Desk & EX Quick Wins** | #7 Merge/Split, #8 Intelligent Routing, #9 Major Incident Portal, #21 Employee Timeline, #22 Smart Recommendations, #24 Mobile Tech Workspace, #25 Service Subscriptions | ~2 Weeks (Medium) | Immediate agent speed, employee deflection, onsite mobile productivity |
| **Phase 2: Security & Governance** | #11 Identity Lifecycle, #12 MFA Tracking, #13 Policy Acknowledgement, #14 Device Compliance, #15 Security Exceptions | ~2.5 Weeks (Medium-High) | SOC2/ISO27001 readiness, automated exception expiry, zero standing gaps |
| **Phase 3: Infrastructure & Business Ops** | #1 Endpoint Center, #2 Patch Management, #3 Config Drift, #4 Backup/DR, #5 Capacity Planning, #6 Omnichannel, #10 Auto Fulfillment, #16 Projects, #17 Budget Forecast, #18 Vendor SLAs, #19 Availability, #20 KB Certification, #23 Surveys | ~4 Weeks (High) | Full-stack infrastructure resilience, project/financial governance |
| **Phase 4: Differentiating Intelligence** | #26 Troubleshooting Lab, #27 Knowledge Graph, #28 Service Simulator, #29 Resolution Quality Scoring, #30 Digital Twin | ~3 Weeks (High) | What-if resilience modeling, knowledge graph diagnostics, digital twin command |

---

## 8. Testing Strategy (Enterprise QA Standard)
1. **Backend Unit & API Integration (`vitest` + `supertest`)**: Schema validation (`400`), tenant boundary isolation (`403`), RBAC negative matrix (`403` for employee/auditor/L1), segregation-of-duties/no-self-approval (`403`), simulation isolation invariants (`is_simulation: true`, 0 live writes), and ZCQL string-number coercion checks.
2. **Frontend Component & UI Tests (`vitest` + `@testing-library/react`)**: Bootstrap 5 navbar toggle & responsive rendering, Landing Page anchor integrity, Auth flows (Google routing + 3-step 6-digit OTP lock before password reset), and RBAC navigation guards.
3. **End-to-End Live Zoho Catalyst Browser QA**: Automated Playwright/browser pass against live Catalyst deployment verifying HTTP 200/201, Data Store reload persistence, zero console/network errors, and `0px` horizontal overflow across `1440x900`, `768x1024`, and `375x812`.
