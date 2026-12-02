# ITDesk Pro – Maintenance & Operations Guide

## Routine Operations
1. **Scheduled SLA Cron (`functions/itdesk_cron`):** Configure a recurring Catalyst Cron schedule (e.g., every 15 minutes) to flag overdue open tickets (`sla_breached = true`) and emit `SLAEvents`.
2. **Log Monitoring:** Inspect Catalyst Function logs via Catalyst Console or `CatalystbyZoho_Get_Logs` for `itdesk_api` and `itdesk_cron`.
3. **Security Hygiene:**
   - Rotate `ITDESK_SESSION_SECRET` periodically via Catalyst Function environment variables.
   - Review `AuditLogs` exports monthly for `user.role_changed`, `TENANT_ISOLATION_VIOLATION`, and `integration.updated` events.
4. **Data Store & Stratus Maintenance:**
   - Export Data Store snapshots periodically using `catalyst ds:export`.
   - Enforce retention policies on temporary diagnostic attachments in Catalyst Stratus.
5. **Upgrades:** Always run `npm run typecheck && npm test && npm run build` and test on Catalyst Development before promoting to Production.
