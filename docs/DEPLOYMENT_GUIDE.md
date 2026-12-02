# ITDesk Pro – Zoho Catalyst Deployment & Rollback Guide

## Prerequisites
1. Zoho Catalyst CLI (`1.29.2` verified installed; logged in via `catalyst login`).
2. Target Catalyst Organization ID, Project ID, and Data Center (`us`, `eu`, `in`, or `au`).
3. Catalyst Data Store tables created from `docs/DATABASE_SCHEMA.md`.
4. Catalyst Stratus bucket created (default name: `itdesk-attachments`, or set `CATALYST_STRATUS_BUCKET`).
5. Environment variables configured on `itdesk_api` in Catalyst Console:
   - `NODE_ENV=production`
   - `ITDESK_SESSION_SECRET=<strong-random-32+-char-secret>`
   - `CATALYST_STRATUS_BUCKET=itdesk-attachments`
   - Optional Zoho integration env vars (`ZOHO_CLIQ_WEBHOOK_URL`, `ZOHO_ASSIST_ORG_ID`, etc.)

## Local Verification (Before Deployment)
```bash
npm run install:all
npm run typecheck
npm test
npm run build
```

## Catalyst Deployment Steps
1. Link the directory to your Catalyst project:
   ```bash
   catalyst project:use <project_id_or_name> --org <org_id> --dc <dc>
   ```
2. Build production artifacts:
   ```bash
   npm run build
   ```
   - `functions/itdesk_api/dist/` contains the compiled Node 20 CommonJS bundle.
   - `client/dist/` contains the Vite production SPA bundle.
3. Deploy to Catalyst Development environment first:
   ```bash
   catalyst deploy
   ```
4. Smoke test live endpoints:
   - `GET /server/itdesk_api/api/v1/health` -> verify `runtime: "zoho_catalyst"` and `status: "operational"`
   - Register a test organization, create a ticket, upload a Stratus attachment, and verify `AuditLogs` row persistence.
5. Promote to Production via Catalyst Console / CLI release flow.

## Rollback Procedure
1. In Zoho Catalyst Console, revert the `itdesk_api` / `itdesk_cron` function version and Client hosting revision to the previous verified release tag.
2. Data Store schema changes should remain additive (new columns/tables only) so rollbacks never break existing records.
