# ITDesk Pro – Zoho Ecosystem Integration Guide

## Verified Connected Services (`ZohoMCP` Audit)
| Provider | Connection / Auth Status | Supported Capabilities in ITDesk Pro | Required Setup to Enable |
| :--- | :--- | :--- | :--- |
| **Zoho Catalyst** | Connected & authenticated (`INVALID_ORG` on placeholder `0`; CLI logged in as `hariharanravikumar2022@gmail.com`) | Functions, Data Store, Stratus, Crons, API Gateway | Provide valid `Catalyst-org` ID, `projectId`, Data Center (`us\|eu\|in\|au`), and provision tables/buckets. |
| **Zoho Cliq** | User OAuth active (`get_current_status` succeeded); org channels require Zoho Org (`not_zoho_organization_user`) | Incident & SLA alert notifications via webhook/channel | Set `ZOHO_CLIQ_WEBHOOK_URL` or `ZOHO_CLIQ_OAUTH_TOKEN` in Catalyst Function env vars. |
| **Zoho Assist** | Disabled in Assist Admin (`error.code: 2000`) | Remote support sessions & diagnostics | Enable in Assist (`Settings -> SmartAssistance -> MCP`) and set `ZOHO_ASSIST_ORG_ID` + token. |
| **Zoho Desk** | OAuth scope missing (`SCOPE_MISMATCH`); `zoho-desk-antigravity` plugin awaiting sign-in | External customer escalation sync | Grant Desk scopes and configure `ZOHO_DESK_ORG_ID` + token. |
| **Zoho Directory** | HTTP 404 (`orgs`) — no Zoho One Directory org | Employee directory & department sync | Requires Zoho One / Directory org and `ZOHO_DIRECTORY_ORG_ID`. |
| **Zoho CRM** | `zoho-crm-plugin_ZohoMCP` awaiting sign-in | Account & vendor contact enrichment | Sign in to `zoho-crm-plugin` or configure `ZOHO_CRM_OAUTH_TOKEN`. |
| **Zoho Analytics / WorkDrive / SalesIQ** | No connected MCP server | BI export, SOP folder sync, live chat intake | Configure Catalyst Connections / OAuth env vars if enabled later. |

> **Honest Telemetry Policy:** Integration health endpoints (`GET /api/v1/integrations` and `GET /api/v1/analytics/service-health`) inspect actual environment credentials and return `not_configured`, `auth_required`, or `connected` — never simulated green statuses.
