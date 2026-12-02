import { Router } from 'express';
import { z } from 'zod';
import { ROLES, type RoleKey } from '../../../../shared/src/rbac';
import type { AuditLog, Organization, User } from '../../../../shared/src/types';
import {
  type AppRequest,
  assertTenantRow,
  requireAuth,
  requirePermission,
  sendError,
  sendSuccess,
  validateBody,
} from '../middleware/security';
import { recordAudit } from '../services/auditService';
import { generateOpaqueToken, sha256Hex } from '../utils/crypto';

export const orgUserRouter = Router();

orgUserRouter.use(requireAuth());

orgUserRouter.get('/platform/orgs', requirePermission('platform:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const orgs = await appReq.store.list<Organization>('Organizations', null);
  sendSuccess(res, orgs);
});

orgUserRouter.get('/org', async (req, res) => {
  const appReq = req as AppRequest;
  const org = await appReq.store.findById<Organization>('Organizations', appReq.auth!.orgId);
  if (!org) {
    sendError(res, 404, 'ORG_NOT_FOUND', 'Organization not found.');
    return;
  }
  sendSuccess(res, org);
});

orgUserRouter.patch(
  '/org',
  requirePermission('org:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(120).optional(),
      domain: z.string().trim().max(120).optional(),
      industry: z.string().trim().max(80).optional(),
      timezone: z.string().trim().max(60).optional(),
      plan_tier: z.enum(['free_starter', 'growth', 'enterprise']).optional(),
      settings_json: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const updated = await appReq.store.update<Organization>('Organizations', appReq.auth!.orgId, req.body);
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'org.updated',
      resourceType: 'Organization',
      resourceId: appReq.auth!.orgId,
      details: req.body,
    });
    sendSuccess(res, updated);
  }
);

orgUserRouter.post('/org/onboarding/complete', requirePermission('org:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const updated = await appReq.store.update<Organization>('Organizations', appReq.auth!.orgId, {
    onboarding_completed: true,
  });
  await recordAudit(appReq.store, {
    orgId: appReq.auth!.orgId,
    actorId: appReq.auth!.userId,
    actorEmail: appReq.auth!.email,
    action: 'org.onboarding_completed',
    resourceType: 'Organization',
    resourceId: appReq.auth!.orgId,
  });
  sendSuccess(res, updated);
});

orgUserRouter.get('/org/departments', async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list('Departments', appReq.auth!.orgId));
});

orgUserRouter.post(
  '/org/departments',
  requirePermission('org:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(100),
      business_unit_id: z.string().optional(),
      manager_user_id: z.string().optional(),
      cost_center: z.string().trim().max(40).optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('Departments', { org_id: appReq.auth!.orgId, ...req.body });
    sendSuccess(res, row, 201);
  }
);

orgUserRouter.get('/org/locations', async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list('Locations', appReq.auth!.orgId));
});

orgUserRouter.post(
  '/org/locations',
  requirePermission('org:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(100),
      address: z.string().trim().max(240).optional().default(''),
      city: z.string().trim().max(80).optional().default(''),
      country: z.string().trim().max(80).optional().default(''),
      timezone: z.string().trim().max(60).optional().default('UTC'),
      is_primary: z.boolean().optional().default(false),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('Locations', { org_id: appReq.auth!.orgId, ...req.body });
    sendSuccess(res, row, 201);
  }
);

orgUserRouter.get('/org/business-units', async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list('BusinessUnits', appReq.auth!.orgId));
});

orgUserRouter.post(
  '/org/business-units',
  requirePermission('org:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(100),
      code: z.string().trim().min(2).max(20),
      head_user_id: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('BusinessUnits', { org_id: appReq.auth!.orgId, ...req.body });
    sendSuccess(res, row, 201);
  }
);

orgUserRouter.get('/users', requirePermission('users:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const users = await appReq.store.list<User & { password_hash?: string }>('Users', appReq.auth!.orgId);
  const sanitized = users.map((u) => ({
    ROWID: u.ROWID,
    org_id: u.org_id,
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    department_id: u.department_id,
    location_id: u.location_id,
    job_title: u.job_title,
    status: u.status,
    email_verified: u.email_verified,
    mfa_enabled: u.mfa_enabled,
    last_login_at: u.last_login_at,
    CREATEDTIME: u.CREATEDTIME,
  }));
  sendSuccess(res, sanitized);
});

orgUserRouter.get('/users/invites', requirePermission('users:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list('UserInvitations', appReq.auth!.orgId));
});

orgUserRouter.post(
  '/users/invite',
  requirePermission('users:manage'),
  validateBody(
    z.object({
      email: z.string().trim().email().toLowerCase(),
      role_key: z.enum(ROLES),
      department_id: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const { email, role_key, department_id } = req.body as {
      email: string;
      role_key: RoleKey;
      department_id?: string;
    };
    if (role_key === 'platform_super_admin' && appReq.auth!.role !== 'platform_super_admin') {
      sendError(res, 403, 'FORBIDDEN_ROLE', 'Tenant administrators cannot invite Platform Super Administrators.');
      return;
    }

    const token = generateOpaqueToken();
    const invite = await appReq.store.insert('UserInvitations', {
      org_id: appReq.auth!.orgId,
      email,
      role_key,
      department_id: department_id || '',
      token_hash: sha256Hex(token),
      expires_at: new Date(Date.now() + 7 * 24 * 3600_000).toISOString(),
      invited_by: appReq.auth!.userId,
    });

    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'user.invited',
      resourceType: 'UserInvitation',
      resourceId: invite.ROWID,
      details: { email, role_key },
    });

    sendSuccess(
      res,
      {
        invite,
        invite_token_preview: process.env.NODE_ENV === 'production' ? undefined : token,
      },
      201
    );
  }
);

orgUserRouter.patch(
  '/users/:id/role',
  requirePermission('users:manage'),
  validateBody(z.object({ role: z.enum(ROLES) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const target = await appReq.store.findById<User>('Users', String(req.params.id));
    if (!assertTenantRow(target, appReq.auth!.orgId, res, 'User')) return;

    if (req.body.role === 'platform_super_admin' && appReq.auth!.role !== 'platform_super_admin') {
      sendError(res, 403, 'FORBIDDEN_ROLE', 'Cannot assign Platform Super Administrator inside a tenant.');
      return;
    }

    const updated = await appReq.store.update<User>('Users', target.ROWID, { role: req.body.role });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'user.role_changed',
      resourceType: 'User',
      resourceId: target.ROWID,
      details: { oldRole: target.role, newRole: req.body.role },
    });
    sendSuccess(res, updated);
  }
);

orgUserRouter.patch(
  '/users/:id/status',
  requirePermission('users:manage'),
  validateBody(z.object({ status: z.enum(['active', 'deactivated']) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const target = await appReq.store.findById<User>('Users', String(req.params.id));
    if (!assertTenantRow(target, appReq.auth!.orgId, res, 'User')) return;

    if (target.ROWID === appReq.auth!.userId && req.body.status === 'deactivated') {
      sendError(res, 400, 'CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own active session.');
      return;
    }

    const updated = await appReq.store.update<User>('Users', target.ROWID, { status: req.body.status });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'user.status_changed',
      resourceType: 'User',
      resourceId: target.ROWID,
      details: { oldStatus: target.status, newStatus: req.body.status },
    });
    sendSuccess(res, updated);
  }
);

orgUserRouter.get('/users/access-history', requirePermission('users:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const logs = await appReq.store.list<AuditLog>('AuditLogs', appReq.auth!.orgId);
  sendSuccess(
    res,
    logs.filter((l) => l.action.startsWith('auth.') || l.action.startsWith('user.'))
  );
});
