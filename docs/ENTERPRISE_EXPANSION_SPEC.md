# ITDesk Pro – Enterprise Advanced Feature Expansion Specification (28 Modules)

## 1. Deduplication & Incremental Architecture Alignment

Before adding net-new tables or routes, every one of the 28 capabilities was mapped against existing ITDesk Pro modules (`shared/src/`, `functions/itdesk_api/src/`, `client/src/`) to eliminate duplication:

- **Existing Capabilities Enhanced In-Place:**
  - `#1` AI Ticket Classification & Prioritization (upgrades `aiService.ts` + `TicketsPage`)
  - `#4` Similar Incident Detection (upgrades `/tickets/duplicates/check` + `TicketsPage`)
  - `#7` IT Operations Command Center (upgrades `CommandCenterPage` + `/analytics/service-health`)
  - `#11` Service Dependency Mapping & `#12` Change Impact Analysis (upgrades `cmdbService.ts` + `ChangeRequests` + `CmdbPage`)
  - `#15` Employee Experience Scoring (upgrades `Tickets.feedback_rating` into org/service EXS & NPS analytics)
  - `#18` Employee Onboarding & Offboarding Workflows (upgrades `LifecycleWorkflows` + `AccessLifecyclePage`)
  - `#24` Software License Compliance & `#26` Asset Lifecycle Intelligence (upgrades `/assets/intelligence` + `AssetsPage`)
- **Net-New Modules Added:** `#2`, `#3`, `#5`, `#6`, `#8`, `#9`, `#10`, `#13`, `#14`, `#16`, `#17`, `#19`, `#20`, `#21`, `#22`, `#23`, `#25`, `#27`, `#28`.

---

## 2. Prioritization Matrix (Business Value vs. Complexity)

| Priority Wave | Modules | Rationale |
| :--- | :--- | :--- |
| **Wave 1 (High Value / Low-Med Complexity)** | `#1`, `#4`, `#7`, `#9`, `#11`, `#12`, `#15`, `#18`, `#24`, `#26` | Builds directly on existing Catalyst Data Store tables (`Tickets`, `CMDBRelationships`, `Assets`, `LifecycleWorkflows`). |
| **Wave 2 (High Value / Medium Complexity)** | `#2`, `#3`, `#5`, `#8`, `#10`, `#14`, `#16`, `#17`, `#27`, `#28` | Adds high-impact AI copilots, event ingestion, correlation, scheduling, workforce balancing, and scorecards. |
| **Wave 3 (Enterprise Governance & Security)** | `#6`, `#13`, `#19`, `#20`, `#21`, `#22`, `#23`, `#25` | Adds JIT PAM, access certifications, security/CVE tracking, SOC2/ISO audit evidence, multilingual UI, runbooks, and IT budgets. |

---

## 3. Detailed Specification for All 28 Modules

> **Global Security & Catalyst Rules Across All 28 Modules:**
> - **Stack:** React + TypeScript + CSS3 frontend; Zoho Catalyst Functions (`itdesk_api`, `itdesk_cron`), Data Store (primary DB, `org_id` tenant-isolated), and Stratus (attachments/evidence).
> - **AI Safety:** AI outputs (`#1`–`#5`, `#14`) are strictly advisory (`requires_human_review: true`); AI never executes privileged changes, approvals, or deletions autonomously.
> - **Zoho Integrations:** Uses only verified connected/configurable adapters (`ZohoMCP` Catalyst, Cliq, Assist, Desk, Directory; plus optional env-configured CRM/Analytics/WorkDrive/SalesIQ). Missing credentials report `not_configured` / `auth_required` honestly.

### Module 1: AI-Powered Ticket Classification and Prioritization *(Enhancement)*
- **Business Problem:** Manual triage delays first response and routes tickets to wrong queues.
- **Objective:** Automatically classify category, ticket type, and suggested priority with confidence & reasoning factors at intake.
- **User Roles:** `employee` (optional preview), `l1_support`, `l2_support`, `service_desk_manager`, `it_manager`.
- **Functional Requirements:** Keyword + token-similarity classifier returning `suggested_category`, `suggested_priority`, `suggested_ticket_type`, `confidence`, and `reasoning_factors[]`.
- **User Workflow:** User types summary/description -> Engineer/User clicks "Run AI Triage" -> Reviews suggestion -> Explicitly clicks "Apply Suggestion".
- **UI Pages & Widgets:** `TicketsPage` create modal triage card; `AiSupportPage` confidence breakdown widget.
- **Backend Logic:** `analyzeTicketWithAI()` in `aiService.ts` persists JSON snapshot to `Tickets.ai_suggestion_json`.
- **Catalyst Data Store Schema:** Uses `Tickets` (`category`, `ticket_type`, `priority_level`, `ai_suggestion_json`).
- **REST API:** `POST /api/v1/ai/analyze-ticket`, `POST /api/v1/tickets`.
- **Zoho Integrations:** Optional Zoho Desk ticket sync when authorized.
- **Permissions & Security:** `ai:review`; never auto-escalates without user/agent submit; tenant-scoped ticket history.
- **Notifications & Automation:** Feeds `AutomationRules` (`ticket_created`) for priority rules.
- **Validation & Test Cases:** Verify `requires_human_review === true`; verify network keywords map to `network` and outage keywords map to `critical`.

### Module 2: AI Root Cause Analysis (RCA) Assistant *(New)*
- **Business Problem:** Engineers spend hours correlating incident notes and infrastructure history to draft RCA reports.
- **Objective:** Synthesize linked incidents, CMDB dependencies, and recent changes into a structured draft RCA for human sign-off.
- **User Roles:** `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `it_manager`, `service_desk_manager`.
- **Functional Requirements:** Accepts `problem_id` or incident text; inspects recent `ChangeRequests`, `CMDBRelationships`, and `KnownErrors`; outputs `probable_causes[]`, `contributing_changes[]`, `recommended_workaround`, and `requires_human_review: true`.
- **User Workflow:** Open Problem -> Click "Generate AI RCA Draft" -> Review probable causes & linked changes -> Edit and save to `Problems.root_cause`.
- **UI Pages & Widgets:** `ProblemsPage` RCA Assistant panel; `AiSupportPage` RCA tab.
- **Backend Logic:** `generateRcaAssistant()` correlates keywords + change timestamps + CMDB edges inside `org_id`.
- **Catalyst Data Store Schema:** `Problems`, `KnownErrors`, `ChangeRequests`, `CMDBRelationships`.
- **REST API:** `POST /api/v1/ai/root-cause`.
- **Zoho Integrations:** Optional Zoho Cliq summary post on explicit engineer approval.
- **Permissions & Security:** `problems:manage` or `ai:review`; cross-tenant `problem_id` blocked (`403`).
- **Notifications & Automation:** Audit-logged `ai.rca_drafted`.
- **Validation & Test Cases:** Verify cross-tenant problem returns `403`; verify recent matching `ChangeRequest` appears in `contributing_changes`.

### Module 3: AI Troubleshooting Copilot *(New)*
- **Business Problem:** L1/L2 engineers repeatedly search across tickets, known errors, and KB articles mid-incident.
- **Objective:** Provide an interactive contextual troubleshooting copilot inside the ticket detail view.
- **User Roles:** `l1_support`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`.
- **Functional Requirements:** Accepts `ticket_id` + `question`; combines ticket context, comments, matched `KnownErrors`, published `KnowledgeArticles`, and `CMDBRelationships` to generate ordered diagnostic steps and safe CLI/check recommendations.
- **User Workflow:** Open Ticket -> Ask Copilot (e.g., "What checks should I run?") -> Copilot returns numbered steps + cited KB/KnownErrors -> Engineer posts chosen steps as comment or internal note.
- **UI Pages & Widgets:** `TicketsPage` detail modal Copilot panel; `AiSupportPage` Copilot mode.
- **Backend Logic:** `runTroubleshootingCopilot()` retrieves tenant-only context and returns structured guidance (`requires_human_review: true`).
- **Catalyst Data Store Schema:** `Tickets`, `TicketComments`, `KnowledgeArticles`, `KnownErrors`.
- **REST API:** `POST /api/v1/ai/copilot`.
- **Zoho Integrations:** Optional Zoho Assist session launch recommendation if Assist adapter is `connected`.
- **Permissions & Security:** `ai:review` + `tickets:manage`; never auto-posts replies or executes remote commands.
- **Notifications & Automation:** Audit log entry on copilot invocation.
- **Validation & Test Cases:** Verify copilot blocks `employee` role (`403`) and returns matching `KnownError` workaround.

### Module 4: Similar Incident Detection *(Enhancement)*
- **Business Problem:** Duplicate outage tickets flood the queue during service degradations.
- **Objective:** Detect open/recent similar tickets & incidents using Jaccard token similarity and allow duplicate linking.
- **User Roles:** `employee` (at creation), `l1_support`, `l2_support`, `service_desk_manager`.
- **Functional Requirements:** Real-time similarity check endpoint + duplicate linking (`duplicate_of_ticket_id`) on `PATCH /tickets/:id`.
- **User Workflow:** Enter ticket title -> View matching active tickets -> Link as duplicate or review existing incident.
- **UI Pages & Widgets:** `TicketsPage` duplicate warning badge & detail selector.
- **Backend Logic:** `analyzeTicketWithAI` token scoring filtered to `org_id`.
- **Catalyst Data Store Schema:** `Tickets.duplicate_of_ticket_id`.
- **REST API:** `GET /api/v1/tickets/duplicates/check`, `PATCH /api/v1/tickets/:id`.
- **Zoho Integrations:** None required.
- **Permissions & Security:** `tickets:create` for check (returns only accessible summary fields), `tickets:manage` to link duplicate.
- **Notifications & Automation:** Updates ticket history on duplicate link.
- **Validation & Test Cases:** Verify similar phrasing returns matched ticket ID; verify tenant isolation.

### Module 5: AI Knowledge Article Generation *(New)*
- **Business Problem:** Valuable resolution knowledge stays buried in closed tickets.
- **Objective:** Convert resolved tickets or problems into structured Markdown KB drafts (`status: 'draft'`) awaiting reviewer approval.
- **User Roles:** `l1_support`, `l2_support`, `l3_infra_engineer`, `service_desk_manager`, `it_manager`.
- **Functional Requirements:** Reads resolved `Ticket` + `TicketComments` -> generates `title`, `category`, `content_md` (Symptoms, Root Cause, Resolution Steps) -> saves as `draft` in `KnowledgeArticles` only on explicit save.
- **User Workflow:** Open resolved ticket -> Click "Draft KB Article" -> Review/edit Markdown -> Save as `draft` or `in_review` -> Manager publishes.
- **UI Pages & Widgets:** `KnowledgeBasePage` "Generate from Ticket" modal; `TicketsPage` detail action.
- **Backend Logic:** `draftKnowledgeFromTicket()` builds structured Markdown; enforces `status: 'draft'` on AI generation.
- **Catalyst Data Store Schema:** `KnowledgeArticles` (`status`, `version`, `version_history_json`).
- **REST API:** `POST /api/v1/ai/generate-kb`.
- **Zoho Integrations:** Optional Zoho WorkDrive SOP export when enabled.
- **Permissions & Security:** `kb:manage` + `ai:review`; cannot bypass review to auto-publish for unprivileged users.
- **Notifications & Automation:** Notifies `service_desk_manager` when submitted `in_review`.
- **Validation & Test Cases:** Verify generated draft contains ticket title/steps and `status === 'draft'`.

### Module 6: Multilingual Employee Support *(New)*
- **Business Problem:** Distributed global workforces struggle with English-only IT portals and KB articles.
- **Objective:** Provide multi-locale UI labels, user language preferences, and ticket/KB locale tagging.
- **User Roles:** All 17 roles (especially `employee`, `org_admin`).
- **Functional Requirements:** Language selector (`en`, `es`, `fr`, `de`, `hi`, `ta`) persisted to `Users.preferred_language`; localized portal strings & quick-submit labels; `locale` field on `Tickets` and `KnowledgeArticles`.
- **User Workflow:** Employee selects preferred language in topbar/portal -> Portal UI updates immediately and tags new tickets with `locale`.
- **UI Pages & Widgets:** `AppShell` language switcher; `EmployeePortalPage` localized headers/labels.
- **Backend Logic:** `PATCH /api/v1/auth/preferences` updates `Users.preferred_language`; `/tickets` & `/kb` store/filter `locale`.
- **Catalyst Data Store Schema:** `Users.preferred_language`, `Tickets.locale`, `KnowledgeArticles.locale`.
- **REST API:** `PATCH /api/v1/auth/preferences`.
- **Zoho Integrations:** None required.
- **Permissions & Security:** Authenticated user updates own preference only.
- **Notifications & Automation:** Localized notification template metadata.
- **Validation & Test Cases:** Verify switching locale updates rendered portal headings and persists preference.

### Module 7: IT Operations Command Center *(Enhancement)*
- **Business Problem:** Operations teams lack a unified real-time pane combining major incidents, monitoring events, predictive SLA warnings, and service health.
- **Objective:** Unify live Data Store operational telemetry, correlated incidents, monitoring events, and Zoho adapter health.
- **User Roles:** `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `l3_infra_engineer`, `security_admin`.
- **Functional Requirements:** Aggregates `Incidents`, `MonitoringEvents`, `SLAEvents` (predictive + breached), `Servers`, `NetworkDevices`, `Services`, and Zoho adapter status. Zero fabricated metrics.
- **User Workflow:** Ops lead opens Command Center -> Views active major incidents, unacknowledged monitoring events, predictive SLA risks -> Converts event to incident or opens incident bridge.
- **UI Pages & Widgets:** `CommandCenterPage` (Major Incidents, Live Events Feed, Predictive SLA Risks, Service Health Matrix, Integration Status).
- **Backend Logic:** `GET /api/v1/analytics/service-health` + `GET /api/v1/events` + `POST /api/v1/slas/predict`.
- **Catalyst Data Store Schema:** `MonitoringEvents`, `Incidents`, `SLAEvents`, `Services`, `Servers`, `NetworkDevices`.
- **REST API:** `GET /api/v1/analytics/service-health`, `GET /api/v1/events`.
- **Zoho Integrations:** Zoho Cliq bridge notifications when configured.
- **Permissions & Security:** `tickets:read_all` / `analytics:read`; strictly org-scoped.
- **Notifications & Automation:** Cliq & in-app alerts on critical monitoring events.
- **Validation & Test Cases:** Verify zero simulated green integrations when env vars missing.

### Module 8: Event-to-Incident Automation *(New)*
- **Business Problem:** Infrastructure alerts from monitoring tools require manual ticket creation, delaying outage response.
- **Objective:** Ingest real monitoring events via authenticated API/webhook and automatically create/correlate Incidents when severity meets policy thresholds.
- **User Roles:** `l3_infra_engineer`, `network_admin`, `system_admin`, `it_manager`, `org_admin`.
- **Functional Requirements:** Ingest `MonitoringEvents` (`source`, `ci_type`, `ci_id`, `severity`, `metric_name`, `message`); deduplicate repeating alerts; auto-create `Ticket` + `IncidentRecord` for `critical`/`high` events when auto-incident rule enabled.
- **User Workflow:** Monitoring webhook posts alert -> Backend stores `MonitoringEvents` -> Auto-creates linked Ticket + Incident (or attaches to existing open correlated incident).
- **UI Pages & Widgets:** `CommandCenterPage` Event Ingestion & Alert Stream table + "Ingest Test Event / Convert to Incident" controls.
- **Backend Logic:** `ingestMonitoringEvent()` checks open events for same `ci_id`, creates Ticket+Incident if threshold met, logs audit trail.
- **Catalyst Data Store Schema:** New `MonitoringEvents` table (`org_id`, `source`, `ci_type`, `ci_id`, `severity`, `message`, `status`, `linked_ticket_id`, `occurred_at`).
- **REST API:** `GET /api/v1/events`, `POST /api/v1/events/ingest`, `POST /api/v1/events/:id/acknowledge`.
- **Zoho Integrations:** Optional Zoho Cliq alert dispatch.
- **Permissions & Security:** `servers:manage` | `network:manage` | `incidents:major` | `automation:manage`.
- **Notifications & Automation:** Auto-notifies service owner & on-call group.
- **Validation & Test Cases:** Verify critical event creates linked ticket/incident; verify duplicate event correlates instead of spamming.

### Module 9: Predictive SLA Alerts *(New)*
- **Business Problem:** Standard SLA alerts fire only *after* a breach has already occurred.
- **Objective:** Proactively flag at-risk tickets when >= 75% of response/resolution window has elapsed or remaining minutes <= 30.
- **User Roles:** `service_desk_manager`, `it_manager`, `l1_support`, `l2_support`, `l3_infra_engineer`.
- **Functional Requirements:** Evaluates open tickets against `response_due_at` and `resolution_due_at`; computes `risk_pct` and `minutes_remaining`; records `SLAEvents` (`event_type: 'predictive_warning'`) once per ticket without duplicates.
- **User Workflow:** Cron or Manager clicks "Run Predictive SLA Scan" -> At-risk tickets surface in `SlaPage` & `CommandCenterPage` -> Assignees receive warning notification.
- **UI Pages & Widgets:** `SlaPage` Predictive Risk Watchlist; `CommandCenterPage` SLA Risk KPI.
- **Backend Logic:** `predictSlaRisks()` in `slaEngine.ts` + cron integration.
- **Catalyst Data Store Schema:** Uses `Tickets` + `SLAEvents` (`event_type: 'predictive_warning'`).
- **REST API:** `POST /api/v1/slas/predict`, `GET /api/v1/slas/risks`.
- **Zoho Integrations:** Optional Zoho Cliq escalation warning.
- **Permissions & Security:** `sla:manage` / `tickets:read_all`.
- **Notifications & Automation:** Creates `Notifications` (`type: 'sla'`) for assignee/manager.
- **Validation & Test Cases:** Verify ticket at 80% elapsed SLA triggers `predictive_warning` and is not duplicated on repeat scan.

### Module 10: Incident Correlation *(New)*
- **Business Problem:** Multiple concurrent incidents often stem from a single upstream failure.
- **Objective:** Group related open incidents by shared CI/service, category, or keyword overlap and recommend parent-problem linking.
- **User Roles:** `l2_support`, `l3_infra_engineer`, `network_admin`, `service_desk_manager`, `it_manager`.
- **Functional Requirements:** Analyzes open `Tickets` (`incident`/`network`) + `Incidents` + `CMDBRelationships`; returns correlation clusters with shared root service/category and confidence score.
- **User Workflow:** Open `IncidentsPage` -> Click "Correlate Active Incidents" -> Inspect cluster -> Link cluster to Problem record.
- **UI Pages & Widgets:** `IncidentsPage` Correlation Clusters card.
- **Backend Logic:** `correlateActiveIncidents()` groups by `service_id`/`asset_id`/`category` + token overlap.
- **Catalyst Data Store Schema:** `Tickets`, `Incidents`, `CMDBRelationships`, `Problems`.
- **REST API:** `GET /api/v1/incidents/correlate`.
- **Zoho Integrations:** Optional Zoho Cliq major incident channel link.
- **Permissions & Security:** `tickets:read_all`, `problems:manage` to create linked problem.
- **Notifications & Automation:** Surfaces cluster alert in Command Center.
- **Validation & Test Cases:** Verify 2+ incidents on same `service_id` or category form a correlation cluster.

### Module 11: Service Dependency Mapping *(Enhancement)*
- **Business Problem:** Teams need visual and structured visibility into how services depend on servers, network gear, and licenses.
- **Objective:** Enhance CMDB relationship graph with upstream/downstream traversal and service dependency explorer.
- **User Roles:** `l3_infra_engineer`, `system_admin`, `network_admin`, `asset_manager`, `it_manager`.
- **Functional Requirements:** Multi-hop graph traversal (`analyzeCmdbBlastRadius` + upstream dependencies), visual dependency list/cards on `CmdbPage`.
- **User Workflow:** Select any Service/Server/Network CI -> View upstream providers and downstream dependents.
- **UI Pages & Widgets:** `CmdbPage` Interactive Dependency Explorer.
- **Backend Logic:** `cmdbService.ts` bidirectional graph traversal.
- **Catalyst Data Store Schema:** `CMDBRelationships`, `Services`, `Servers`, `NetworkDevices`, `Assets`.
- **REST API:** `GET /api/v1/cmdb/relationships`, `GET /api/v1/cmdb/impact/:nodeId`.
- **Zoho Integrations:** None required.
- **Permissions & Security:** `assets:read`, `cmdb:manage` for edits.
- **Notifications & Automation:** Audit-logged edge creation/deletion.
- **Validation & Test Cases:** Verify multi-hop `service -> server -> network` dependency resolution.

### Module 12: Change Impact Analysis *(Enhancement)*
- **Business Problem:** Approvers approve changes without knowing the downstream business services impacted.
- **Objective:** Automatically compute CMDB blast radius for `ChangeRequests.affected_service_ids` during submission and CAB review.
- **User Roles:** `changes:create` roles + `changes:approve` CAB (`it_manager`, `security_admin`, `l3_infra_engineer`, `org_owner`, `org_admin`).
- **Functional Requirements:** `GET /api/v1/changes/:id/impact` and automatic `computed_blast_radius` attached to change view.
- **User Workflow:** Engineer creates Change selecting affected CIs -> CAB views computed blast radius score & affected Tier-1 services before approving.
- **UI Pages & Widgets:** `ChangesPage` Impact Analysis drawer/badge.
- **Backend Logic:** Calls `analyzeCmdbBlastRadius` across all `affected_service_ids`.
- **Catalyst Data Store Schema:** `ChangeRequests`, `CMDBRelationships`, `Services`.
- **REST API:** `GET /api/v1/changes/:id/impact`.
- **Zoho Integrations:** Optional Cliq CAB notification for high-blast-radius changes.
- **Permissions & Security:** `tickets:read_all` / `changes:approve`.
- **Notifications & Automation:** Flags high-risk changes when `blast_radius_score >= 5`.
- **Validation & Test Cases:** Verify Tier-1 dependent services surface in `GET /changes/:id/impact`.

### Module 13: Automated Runbooks *(New)*
- **Business Problem:** Repetitive diagnostic and remediation procedures are executed inconsistently by hand.
- **Objective:** Provide structured, RBAC-gated operational runbooks with step-by-step execution tracking and mandatory authorization for privileged steps.
- **User Roles:** `l2_support`, `l3_infra_engineer`, `system_admin`, `network_admin`, `security_admin`, `it_manager`.
- **Functional Requirements:** Define `Runbooks` (`name`, `category`, `steps_json`, `requires_approval`); execute runbook against a ticket/server creating an audited `RunbookExecutions` record; approval-gated execution when `requires_approval: true`.
- **User Workflow:** Select Runbook -> Link target Ticket/Server -> (If privileged, obtain approval) -> Record step-by-step execution outcome.
- **UI Pages & Widgets:** `AutomationPage` Runbooks tab + Execution History.
- **Backend Logic:** Enforces `runbooks:execute` permission + approval check if `requires_approval === true`, writes `AuditLogs`.
- **Catalyst Data Store Schema:** `Runbooks`, `RunbookExecutions`.
- **REST API:** `GET/POST /api/v1/runbooks`, `POST /api/v1/runbooks/:id/execute`.
- **Zoho Integrations:** Optional Zoho Cliq execution notification.
- **Permissions & Security:** `automation:manage` (author), `runbooks:execute` (run); `employee`/`auditor` blocked (`403`).
- **Notifications & Automation:** Audit-logged `runbook.executed`.
- **Validation & Test Cases:** Verify privileged runbook cannot execute without approval/permission.

### Module 14: Conversational IT Virtual Assistant *(New)*
- **Business Problem:** Employees prefer conversational help over navigating multiple forms.
- **Objective:** Provide an authenticated self-service virtual assistant grounded strictly in real published KB articles, the user's open tickets/appointments/reservations, and guided ticket creation.
- **User Roles:** All authenticated internal roles (`employee` through `org_owner`).
- **Functional Requirements:** Accepts natural language message -> searches published `KnowledgeArticles`, user's `Tickets`, `SupportAppointments`, and `Services` -> returns grounded answers, quick links, or a pre-filled ticket draft (user confirms before creating).
- **User Workflow:** Employee opens Virtual Assistant -> Asks "What is my ticket status?" or "VPN not working" -> Receives live ticket status or matching KB steps + button to submit ticket.
- **UI Pages & Widgets:** `EmployeePortalPage` Assistant panel & `AppShell` quick-assistant modal.
- **Backend Logic:** `handleVirtualAssistantQuery()` scoped strictly to `req.auth.userId` & `req.auth.orgId`.
- **Catalyst Data Store Schema:** Reads `KnowledgeArticles`, `Tickets`, `Services`, `SupportAppointments`.
- **REST API:** `POST /api/v1/assistant/chat`.
- **Zoho Integrations:** Optional Zoho SalesIQ handoff link when configured.
- **Permissions & Security:** Authenticated; never leaks other users' or other tenants' tickets.
- **Notifications & Automation:** Optional ticket creation when user explicitly confirms.
- **Validation & Test Cases:** Verify user A's query never reveals user B's private ticket.

### Module 15: Employee Experience Scoring (EXS) *(Enhancement)*
- **Business Problem:** Ticket counts alone do not measure employee IT satisfaction or productivity friction.
- **Objective:** Aggregate ticket CSAT ratings, resolution speed, SLA adherence, and KB helpfulness into an org-wide & per-category Employee Experience Score (0–100).
- **User Roles:** `employee` (submit feedback), `service_desk_manager`, `it_manager`, `org_owner`, `auditor`.
- **Functional Requirements:** Computes EXS (`avg_csat`, `response_rate`, `sla_satisfaction_index`, `exs_score`) from real `Tickets.feedback_rating` and `KnowledgeArticles` votes.
- **User Workflow:** Employee rates resolved ticket 1–5 -> Analytics & Service Desk Manager dashboard updates EXS scorecards.
- **UI Pages & Widgets:** `AnalyticsPage` EXS Scorecard widget; `TicketsPage` feedback prompt on resolved tickets.
- **Backend Logic:** `GET /api/v1/analytics/experience`.
- **Catalyst Data Store Schema:** Uses `Tickets.feedback_rating`, `Tickets.feedback_comment`, `KnowledgeArticles.helpful_count`.
- **REST API:** `POST /api/v1/tickets/:id/feedback`, `GET /api/v1/analytics/experience`.
- **Zoho Integrations:** Optional Zoho Analytics dataset export.
- **Permissions & Security:** Only ticket requester (or manager) can submit feedback; `analytics:read` for org-wide EXS.
- **Notifications & Automation:** Alerts `service_desk_manager` when rating <= 2.
- **Validation & Test Cases:** Verify non-requester employee cannot submit feedback on another employee's ticket (`403`).

### Module 16: IT Support Appointment Booking *(New)*
- **Business Problem:** Walk-up and hardware swap requests create unpredictable desk queues.
- **Objective:** Allow employees to book scheduled IT support time slots (in-person or remote) with conflict checks.
- **User Roles:** `employee`, `department_manager`, `l1_support`, `l2_support`, `service_desk_manager`.
- **Functional Requirements:** Book slot (`topic`, `location_id`, `scheduled_at`, `duration_minutes`, `mode`), assign engineer, update status (`scheduled`, `completed`, `cancelled`).
- **User Workflow:** Employee picks date/time & topic -> Appointment booked -> L1 engineer sees upcoming schedule and marks complete.
- **UI Pages & Widgets:** `AppointmentsReservationsPage` (linked from Portal & Sidebar).
- **Backend Logic:** Checks double-booking per engineer/slot inside `org_id`.
- **Catalyst Data Store Schema:** `SupportAppointments` (`org_id`, `requester_id`, `engineer_id`, `topic`, `mode`, `scheduled_at`, `duration_minutes`, `status`).
- **REST API:** `GET/POST /api/v1/appointments`, `PATCH /api/v1/appointments/:id`.
- **Zoho Integrations:** Optional Zoho Assist link for `remote` appointments.
- **Permissions & Security:** `tickets:create` to book; `tickets:manage` to assign/complete.
- **Notifications & Automation:** Creates booking & reminder `Notifications`.
- **Validation & Test Cases:** Verify employee sees own appointments while support sees org schedule.

### Module 17: IT Equipment Reservation *(New)*
- **Business Problem:** Loaner laptops, projectors, and conference kits get double-booked or lost.
- **Objective:** Enable date-bounded reservations against `in_stock` `Assets` with overlap prevention.
- **User Roles:** `employee`, `department_manager`, `asset_manager`, `l1_support`.
- **Functional Requirements:** Select `asset_id` + `start_date` + `end_date` -> backend checks overlapping active/approved reservations -> approves & tracks checkout/return.
- **User Workflow:** Employee requests loaner asset for travel dates -> Asset Manager approves -> Asset checked out & returned.
- **UI Pages & Widgets:** `AppointmentsReservationsPage` Equipment Loaner tab; `AssetsPage` availability badge.
- **Backend Logic:** Date-range overlap validation `(reqStart <= existingEnd && reqEnd >= existingStart)`.
- **Catalyst Data Store Schema:** `EquipmentReservations` (`org_id`, `asset_id`, `requester_id`, `start_date`, `end_date`, `purpose`, `status`).
- **REST API:** `GET/POST /api/v1/reservations`, `PATCH /api/v1/reservations/:id`.
- **Zoho Integrations:** None required.
- **Permissions & Security:** `tickets:create` to reserve; `assets:manage` to approve/checkout/return.
- **Notifications & Automation:** Alerts Asset Manager on new reservation and overdue returns.
- **Validation & Test Cases:** Verify overlapping reservation for same `asset_id` returns `409 CONFLICT`.

### Module 18: Employee Onboarding and Offboarding Workflows *(Enhancement)*
- **Business Problem:** Manual checklists miss deprovisioning steps or delay day-1 hardware/access readiness.
- **Objective:** Enhance `LifecycleWorkflows` with interactive step completion, linked access/asset tasks, and offboarding security verification.
- **User Roles:** `org_owner`, `org_admin`, `department_manager`, `system_admin`, `security_admin`, `asset_manager`.
- **Functional Requirements:** Launch onboarding/offboarding workflow -> toggle checklist steps -> auto-complete when all steps done -> write audit log on offboarding completion.
- **User Workflow:** HR/Admin launches offboarding -> System Admin & Asset Manager check off token revocation, access removal, and laptop return -> Workflow closes with audit entry.
- **UI Pages & Widgets:** `AccessLifecyclePage` interactive checklist drawer.
- **Backend Logic:** `PATCH /api/v1/lifecycle-workflows/:id` validates checklist JSON and logs audit event.
- **Catalyst Data Store Schema:** `LifecycleWorkflows`.
- **REST API:** `GET/POST/PATCH /api/v1/lifecycle-workflows`.
- **Zoho Integrations:** Optional Zoho Directory user activation/deactivation when Directory org is connected.
- **Permissions & Security:** `org:manage` (launch), `access:provision` (execute steps).
- **Notifications & Automation:** Notifies assigned provisioning teams.
- **Validation & Test Cases:** Verify step toggle persists and transitions status to `completed`.

### Module 19: Privileged Access Management (PAM) *(New)*
- **Business Problem:** Standing admin privileges on production servers and databases expand breach blast radius.
- **Objective:** Enforce Just-In-Time (JIT), time-bound privileged access elevation with mandatory Security/Owner approval and expiry tracking.
- **User Roles:** `l3_infra_engineer`, `system_admin`, `network_admin`, `security_admin`, `org_owner`, `org_admin`, `auditor`.
- **Functional Requirements:** Request elevation (`target_resource`, `privilege_scope`, `duration_minutes`, `justification`, `ticket_id`) -> Approval by `security_admin`/`org_owner` (`pam:approve`) -> Time-stamped `expires_at` -> Revoke action (`pam:approve`).
- **User Workflow:** Engineer requests 60-min prod SSH elevation -> Security Admin approves -> Session active until `expires_at` -> Auto/manual revocation logged.
- **UI Pages & Widgets:** `SecurityGovernancePage` PAM tab.
- **Backend Logic:** Enforces `duration_minutes <= 480`, blocks self-approval if policy requires, writes immutable `AuditLogs`.
- **Catalyst Data Store Schema:** `PrivilegedAccessRequests`.
- **REST API:** `GET/POST /api/v1/pam/requests`, `POST /api/v1/pam/requests/:id/decide`, `POST /api/v1/pam/requests/:id/revoke`.
- **Zoho Integrations:** Optional Zoho Cliq security alert on elevation approval.
- **Permissions & Security:** `access:request` (request), `pam:approve` (`security_admin`, `org_owner`, `org_admin`); AI never approves PAM.
- **Notifications & Automation:** Immediate alert to `security_admin` on elevation.
- **Validation & Test Cases:** Verify `l1_support` or requester cannot self-approve PAM (`403`).

### Module 20: Access Certification *(New)*
- **Business Problem:** Stale user permissions accumulate across applications without periodic attestation.
- **Objective:** Run periodic access certification reviews where reviewers certify or revoke user entitlements for compliance.
- **User Roles:** `security_admin`, `org_owner`, `org_admin`, `department_manager`, `auditor`.
- **Functional Requirements:** Create certification campaign (`title`, `reviewer_id`, `target_user_id`, `entitlement_summary`, `due_date`) -> Reviewer records `certified` or `revoked` with notes -> Logged to `AuditLogs`.
- **User Workflow:** Security Admin launches quarterly review -> Reviewer certifies active roles or revokes stale access -> Auditor exports results.
- **UI Pages & Widgets:** `SecurityGovernancePage` Access Certification tab.
- **Backend Logic:** Validates reviewer permission (`access:approve` | `security:manage`), records `decided_at` & `AuditLogs`.
- **Catalyst Data Store Schema:** `AccessCertifications`.
- **REST API:** `GET/POST /api/v1/access-certifications`, `POST /api/v1/access-certifications/:id/decide`.
- **Zoho Integrations:** Optional Zoho Directory role sync when connected.
- **Permissions & Security:** `security:manage` / `access:approve`; `auditor` read-only.
- **Notifications & Automation:** Reminder notifications before `due_date`.
- **Validation & Test Cases:** Verify `auditor` can read certifications but gets `403` on decide.

### Module 21: Security Incident Management *(New)*
- **Business Problem:** Security breaches require strict containment, TLP classification, and restricted visibility separate from general IT tickets.
- **Objective:** Provide a dedicated Security Incident workflow restricted to Security, Infra, and Executive governance roles.
- **User Roles:** `security_admin`, `org_owner`, `org_admin`, `it_manager`, `l3_infra_engineer`, `auditor` (read-only).
- **Functional Requirements:** Track `tlp_level` (`white`/`green`/`amber`/`red`), `threat_category`, `containment_status`, `affected_assets_json`, `ioc_notes`.
- **User Workflow:** Security Admin logs security incident -> Tracks containment (`investigating` -> `contained` -> `eradicated` -> `recovered`) -> Links audit evidence.
- **UI Pages & Widgets:** `SecurityGovernancePage` Security Incidents tab.
- **Backend Logic:** Strictly restricts read/write away from `employee`, `external_vendor`, and `l1_support` (`security:manage` or `incidents:major`).
- **Catalyst Data Store Schema:** `SecurityIncidents`.
- **REST API:** `GET/POST/PATCH /api/v1/security-incidents`.
- **Zoho Integrations:** Optional Zoho Cliq private security channel alert.
- **Permissions & Security:** `security:manage` (`security_admin`, `org_owner`, `org_admin`, `it_manager`); `auditor` read-only.
- **Notifications & Automation:** Immediate high-priority alert to `security_admin` & `org_owner`.
- **Validation & Test Cases:** Verify `employee` and `l1_support` receive `403` on `/security-incidents`.

### Module 22: Vulnerability Tracking *(New)*
- **Business Problem:** Unpatched CVEs across servers and network devices expose production infrastructure.
- **Objective:** Track CVEs, CVSS severity, affected servers/devices, remediation deadlines, and patch verification status.
- **User Roles:** `security_admin`, `system_admin`, `network_admin`, `l3_infra_engineer`, `it_manager`, `auditor`.
- **Functional Requirements:** Record `cve_id`, `title`, `cvss_score`, `severity`, `affected_ci_id`, `remediation_due_at`, `status` (`open`, `in_remediation`, `patched`, `accepted_risk`).
- **User Workflow:** Security Admin logs CVE -> Assigns to System/Network Admin -> Admin patches and marks `patched` -> Security verifies.
- **UI Pages & Widgets:** `SecurityGovernancePage` Vulnerability Register tab.
- **Backend Logic:** Auto-computes severity tier from CVSS (`>=9.0` critical, `>=7.0` high, `>=4.0` medium) and links to `Servers`/`NetworkDevices`.
- **Catalyst Data Store Schema:** `Vulnerabilities`.
- **REST API:** `GET/POST/PATCH /api/v1/vulnerabilities`.
- **Zoho Integrations:** None required.
- **Permissions & Security:** `security:manage` | `servers:manage` | `network:manage`; `auditor` read-only.
- **Notifications & Automation:** Alerts CI owner on critical/high CVEs.
- **Validation & Test Cases:** Verify CVSS `9.8` classifies as `critical`; verify `employee` gets `403`.

### Module 23: Audit Evidence Management *(New)*
- **Business Problem:** Compliance audits (SOC 2, ISO 27001) require organized, verifiable evidence artifacts beyond raw activity logs.
- **Objective:** Store compliance controls, attach Stratus-backed evidence documents, and track auditor verification sign-off.
- **User Roles:** `security_admin`, `auditor`, `org_owner`, `org_admin`, `it_manager`.
- **Functional Requirements:** Create evidence records (`framework`, `control_code`, `title`, `notes`, optional Stratus attachment key) and verify/sign off (`status: 'verified'`).
- **User Workflow:** Security Admin uploads control evidence -> Auditor inspects and marks `verified` -> Exportable in compliance view.
- **UI Pages & Widgets:** `AuditPage` Compliance Evidence tab.
- **Backend Logic:** Validates framework (`SOC2`, `ISO27001`, `HIPAA`, `GDPR`, `PCI`), enforces `audit:evidence` on verification.
- **Catalyst Data Store Schema:** `AuditEvidence`.
- **REST API:** `GET/POST /api/v1/audit-evidence`, `PATCH /api/v1/audit-evidence/:id/verify`.
- **Zoho Integrations:** Catalyst Stratus for immutable file evidence storage.
- **Permissions & Security:** `audit:read` (view), `audit:evidence` (`security_admin`, `org_owner`, `org_admin`, `auditor` verify).
- **Notifications & Automation:** Logs `audit.evidence_verified`.
- **Validation & Test Cases:** Verify `employee` cannot access `/audit-evidence` (`403`).

### Module 24: Software License Compliance *(Enhancement)*
- **Business Problem:** Over-deployed seats risk vendor audit penalties while unused seats waste budget.
- **Objective:** Compute seat compliance status (`compliant`, `over_allocated`, `under_utilized`), renewal countdowns, and true-up alerts.
- **User Roles:** `asset_manager`, `procurement_manager`, `it_manager`, `org_owner`, `auditor`.
- **Functional Requirements:** Evaluates `SoftwareLicenses` (`used_seats > total_seats` -> `over_allocated`; utilization `< 50%` -> `reclaim_candidate`) + renewal within 45 days.
- **User Workflow:** Open Assets & Licenses -> View Compliance & Reclamation panel -> Reclaim unused seats or initiate procurement.
- **UI Pages & Widgets:** `AssetsPage` License Compliance card.
- **Backend Logic:** `GET /api/v1/licenses/compliance` computes compliance flags and potential savings.
- **Catalyst Data Store Schema:** Uses `SoftwareLicenses`.
- **REST API:** `GET /api/v1/licenses/compliance`.
- **Zoho Integrations:** Optional Zoho Books/Procurement alignment if enabled.
- **Permissions & Security:** `assets:read`.
- **Notifications & Automation:** Emits notification when `used_seats > total_seats`.
- **Validation & Test Cases:** Verify `used_seats: 12, total_seats: 10` flags `over_allocated`.

### Module 25: IT Budget Management *(New)*
- **Business Problem:** IT leaders lack real-time visibility comparing allocated department budgets against hardware, license, and procurement spend.
- **Objective:** Track fiscal-year IT budgets by category/department and compute real-time spend utilization from `Assets`, `SoftwareLicenses`, `Contracts`, and `PurchaseRequests`.
- **User Roles:** `org_owner`, `org_admin`, `it_manager`, `procurement_manager`, `asset_manager`, `department_manager`, `auditor`.
- **Functional Requirements:** CRUD `ITBudgets` (`fiscal_year`, `category`, `department_id`, `allocated_amount`) + live variance calculation against approved `PurchaseRequests` + `Assets` + `SoftwareLicenses`.
- **User Workflow:** IT/Procurement Manager sets FY budget -> System computes committed & actual spend -> Alerts when utilization >= 85%.
- **UI Pages & Widgets:** `WorkforceBudgetPage` IT Budgets & Spend Variance tab.
- **Backend Logic:** `budgets:manage` for writes; aggregates real spend from Data Store tables.
- **Catalyst Data Store Schema:** `ITBudgets`.
- **REST API:** `GET/POST/PATCH /api/v1/budgets`, `GET /api/v1/budgets/summary`.
- **Zoho Integrations:** Optional Zoho Analytics sync.
- **Permissions & Security:** `analytics:read` (read), `budgets:manage` (`org_owner`, `org_admin`, `it_manager`, `procurement_manager`).
- **Notifications & Automation:** Budget threshold warning at >= 85% utilization.
- **Validation & Test Cases:** Verify `employee` cannot create budget (`403`); verify variance math matches Data Store rows.

### Module 26: Asset Lifecycle Intelligence *(Enhancement)*
- **Business Problem:** Aging hardware and expiring warranties cause sudden downtime and unbudgeted replacements.
- **Objective:** Compute asset age, warranty risk windows (30/60/90 days), replacement candidates, and depreciation estimates.
- **User Roles:** `asset_manager`, `it_manager`, `procurement_manager`, `system_admin`, `auditor`.
- **Functional Requirements:** Enhances `/assets/intelligence` with `eol_candidates[]`, `warranty_alerts[]`, and `estimated_replacement_budget`.
- **User Workflow:** Asset Manager inspects Asset Lifecycle Intelligence -> Flags aging assets for replacement PR.
- **UI Pages & Widgets:** `AssetsPage` Lifecycle Intelligence panel.
- **Backend Logic:** Computes asset age from `purchase_date` (> 36 months) and warranty expiry windows.
- **Catalyst Data Store Schema:** Uses `Assets`.
- **REST API:** `GET /api/v1/assets/intelligence`.
- **Zoho Integrations:** None required.
- **Permissions & Security:** `analytics:read` / `assets:read`.
- **Notifications & Automation:** Cron/manager alert on expiring warranties.
- **Validation & Test Cases:** Verify asset older than 3 years appears in `eol_candidates`.

### Module 27: Engineer Skill and Workload Management *(New)*
- **Business Problem:** Ticket assignments overload senior engineers while underutilizing specialists with matching skills.
- **Objective:** Track engineer skill tags, certification levels, max concurrent capacity, and live open-ticket workload with smart assignment recommendations.
- **User Roles:** `service_desk_manager`, `it_manager`, `org_admin`, `l1_support`, `l2_support`, `l3_infra_engineer`, `network_admin`, `system_admin`, `security_admin`.
- **Functional Requirements:** `EngineerProfiles` (`user_id`, `skills_json`, `certifications_json`, `max_concurrent_tickets`, `availability_status`) + `GET /api/v1/workforce/recommendations?category=...` ranking available engineers by skill match + lowest active ticket load.
- **User Workflow:** Manager configures team skills/capacities -> Views real-time workload bars -> Uses recommended assignee when triaging tickets.
- **UI Pages & Widgets:** `WorkforceBudgetPage` Engineer Skills & Workload tab.
- **Backend Logic:** Counts open assigned `Tickets` per engineer dynamically from Data Store and computes utilization %.
- **Catalyst Data Store Schema:** `EngineerProfiles`.
- **REST API:** `GET/POST /api/v1/workforce/profiles`, `GET /api/v1/workforce/workload`.
- **Zoho Integrations:** Optional Zoho Cliq availability status when connected.
- **Permissions & Security:** `users:read` (view workload), `workforce:manage` (`service_desk_manager`, `it_manager`, `org_admin`, `org_owner`).
- **Notifications & Automation:** Flags overloaded engineers (`active_tickets >= max_concurrent_tickets`).
- **Validation & Test Cases:** Verify engineer with matching skill & lower ticket count ranks #1.

### Module 28: IT Service Performance Scorecards *(New)*
- **Business Problem:** Business stakeholders need executive scorecards per IT service rather than raw ticket dumps.
- **Objective:** Generate monthly/rolling performance scorecards per `ITService` combining SLA compliance %, ticket volume, incident count, MTTR hours, CSAT, and health grade (`A`–`D`).
- **User Roles:** `org_owner`, `org_admin`, `it_manager`, `service_desk_manager`, `department_manager`, `auditor`.
- **Functional Requirements:** Aggregates `Services` + linked `Tickets` + `Incidents` -> calculates `sla_compliance_pct`, `avg_resolution_hours`, `avg_csat`, and composite `score` (0–100) + `grade`.
- **User Workflow:** Executive opens Analytics -> Selects Service Scorecards tab -> Reviews service grades and drills into degraded services.
- **UI Pages & Widgets:** `AnalyticsPage` Service Performance Scorecards table & grade badges.
- **Backend Logic:** `GET /api/v1/analytics/service-scorecards` deterministic aggregation from Catalyst Data Store.
- **Catalyst Data Store Schema:** `Services`, `Tickets`, `Incidents`.
- **REST API:** `GET /api/v1/analytics/service-scorecards`.
- **Zoho Integrations:** Optional Zoho Analytics export.
- **Permissions & Security:** `analytics:read`.
- **Notifications & Automation:** Flags services dropping below Grade `B`.
- **Validation & Test Cases:** Verify service with breached tickets produces lower score/grade than healthy service.
