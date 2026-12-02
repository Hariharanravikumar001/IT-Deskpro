# ITDesk Pro – Enterprise Architecture Document

## 1. Platform Overview

**ITDesk Pro** is a multi-tenant SaaS Enterprise IT Service Management (ITSM) & Infrastructure Support Platform built exclusively on the **Zoho Catalyst** serverless ecosystem and a **React + TypeScript + CSS3** frontend.

## 2. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, HTML5, CSS3 (Design Tokens + Modular CSS) | Responsive multi-role SPA & Public Enterprise SaaS Website |
| **API Layer** | Zoho Catalyst API Gateway + Advanced I/O Serverless Function (`itdesk_api`) | Tenant-isolated REST API, RBAC enforcement, validation, audit logging |
| **Background Jobs** | Zoho Catalyst Cron / Basic I/O Function (`itdesk_cron`) | SLA breach checks, escalations, maintenance reminders, contract expiry alerts |
| **Database** | Zoho Catalyst Data Store (ZCQL + Table Row APIs) | Primary multi-tenant relational datastore (34 tables) |
| **Object Storage** | Zoho Catalyst Stratus | Ticket attachments, SOP documents, vendor quotes, evidence files |
| **Authentication** | Zoho Catalyst Authentication + Signed App Session Tokens | Identity, verification, password reset, MFA/SSO readiness |
| **Integrations** | Modular Catalyst Adapter Layer | Optional Zoho Cliq, Assist, Desk, Directory, CRM, WorkDrive, Analytics, SalesIQ |

## 3. Application Folder Structure

```text
IT Desk pro/
├── catalyst.json                    # Catalyst project manifest (client + functions)
├── package.json                     # Workspace root scripts (dev, test, build, typecheck)
├── docs/
│   ├── ARCHITECTURE.md              # System architecture & folder structure
│   ├── DATABASE_SCHEMA.md           # 34-table Catalyst Data Store schema & indexes
│   ├── API_DOCUMENTATION.md         # REST API endpoints, payloads, and error codes
│   ├── RBAC_MATRIX.md               # 17-role permission & visibility matrix
│   ├── DESIGN_SYSTEM.md             # Enterprise UI/UX tokens and component library
│   ├── SECURITY.md                  # Security controls, tenant isolation, secrets policy
│   ├── INTEGRATIONS.md              # Zoho ecosystem integration adapters & MCP mapping
│   ├── DEPLOYMENT_GUIDE.md          # Catalyst deployment & rollback procedures
│   ├── USER_GUIDE.md                # Role-based operational guide
│   └── MAINTENANCE_GUIDE.md         # Operations, cron monitoring, backups, upgrades
├── shared/
│   └── src/
│       ├── types.ts                 # Shared domain models across frontend & backend
│       └── rbac.ts                  # Canonical 17 roles, permissions & role-metadata
├── functions/
│   ├── itdesk_api/                  # Catalyst Advanced I/O Serverless Function
│   │   ├── catalyst-config.json
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts             # Catalyst HTTP entry point & Express-compatible router
│   │       ├── config/              # Env validation & constants
│   │       ├── datastore/           # Catalyst Data Store & Stratus adapter + in-memory test driver
│   │       ├── middleware/          # Auth, TenantGuard, PermissionGuard, RateLimit, ErrorHandler
│   │       ├── services/            # SLA engine, AI triage, CMDB graph, Audit, Notifications, Zoho adapters
│   │       └── routes/              # Domain route modules covering all 25 ITSM modules
│   └── itdesk_cron/                 # Catalyst Cron / Job Function
│       ├── catalyst-config.json
│       ├── package.json
│       └── index.js
└── client/                          # React + TypeScript + Vite SPA (Catalyst Client)
    ├── client-package.json
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── styles/                  # Design tokens, base typography, layout primitives
        ├── components/              # Reusable UI kit (DataTable, Modal, Charts, Badges, Shell)
        ├── context/                 # AuthContext, TenantContext, Toast/NotificationContext
        ├── services/                # Typed API client & permission helpers
        ├── pages/
        │   ├── public/              # 16-section SaaS Landing Page & Contact/Resources
        │   ├── auth/                # Login, Org Register, Invite Accept, Forgot/Reset, Onboarding
        │   └── app/                 # Role Dashboards + 25 ITSM Modules + 15 Enterprise Features
        └── App.tsx
```

## 4. Multi-Tenant & Security Architecture

1. **Zero Trust Frontend:** Frontend role routing only improves UX. Every API endpoint enforces:
   - Session verification (`requireAuth`)
   - Active user & organization check (`requireTenantScope`)
   - Granular permission check (`requirePermission(...)`)
   - Row-level `org_id` ownership verification on every read, update, and delete
2. **Public Registration Hardening:** Public organization signup creates a new isolated organization and assigns the creator `Organization Owner` for that new org only. Public users can never self-assign `Platform Super Administrator` or join an existing org without a cryptographic invitation token.
3. **Subscription Readiness:** `Organizations` stores `plan_tier` (`free_starter`, `growth`, `enterprise`) and `subscription_status`. All core Phase 1–6 ITSM features work cleanly on `free_starter` with entitlement hooks ready for future billing plans.
4. **No Fabricated Live Telemetry:** The Service Health Dashboard and Command Center aggregate real Catalyst Data Store records and report actual adapter connection health (`connected`, `not_configured`, `authorization_required`, `disabled`).
