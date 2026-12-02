import { Router } from 'express';
import { z } from 'zod';
import { hasPermission } from '../../../../shared/src/rbac';
import type {
  AccessRequest,
  ApprovalRecord,
  ChangeRequest,
  Contract,
  KnowledgeArticle,
  LifecycleWorkflow,
  MaintenanceSchedule,
  PurchaseRequest,
  RemoteSession,
  Ticket,
  Vendor,
} from '../../../../shared/src/types';
import {
  type AppRequest,
  assertTenantRow,
  requireAuth,
  requirePermission,
  sendError,
  sendSuccess,
  validateBody,
} from '../middleware/security';
import { notifyUser, recordAudit } from '../services/auditService';
import { analyzeCmdbBlastRadius } from '../services/cmdbService';
import type { CMDBRelationship } from '../../../../shared/src/types';

export const governanceRouter = Router();
governanceRouter.use(requireAuth());

governanceRouter.get('/access-requests', async (req, res) => {
  const appReq = req as AppRequest;
  const rows = await appReq.store.list<AccessRequest>('AccessRequests', appReq.auth!.orgId);
  if (hasPermission(appReq.auth!.role, 'access:approve') || hasPermission(appReq.auth!.role, 'access:provision')) {
    sendSuccess(res, rows);
    return;
  }
  sendSuccess(
    res,
    rows.filter((r) => r.requester_id === appReq.auth!.userId || r.target_user_id === appReq.auth!.userId)
  );
});

governanceRouter.post(
  '/access-requests',
  requirePermission('access:request'),
  validateBody(
    z.object({
      target_user_id: z.string().optional(),
      application_name: z.string().trim().min(2).max(120),
      access_level: z.string().trim().min(2).max(80),
      justification: z.string().trim().min(3).max(1000),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const item = await appReq.store.insert('AccessRequests', {
      org_id: appReq.auth!.orgId,
      requester_id: appReq.auth!.userId,
      target_user_id: req.body.target_user_id || appReq.auth!.userId,
      application_name: req.body.application_name,
      access_level: req.body.access_level,
      justification: req.body.justification,
      status: 'pending_approval',
    });

    await appReq.store.insert('Approvals', {
      org_id: appReq.auth!.orgId,
      entity_type: 'access',
      entity_id: item.ROWID,
      entity_title: `Access: ${req.body.application_name} (${req.body.access_level})`,
      step_order: 1,
      approver_role: 'security_admin',
      decision: 'pending',
    });
    sendSuccess(res, item, 201);
  }
);

governanceRouter.post('/access-requests/:id/provision', requirePermission('access:provision'), async (req, res) => {
  const appReq = req as AppRequest;
  const item = await appReq.store.findById<AccessRequest>('AccessRequests', String(req.params.id));
  if (!assertTenantRow(item, appReq.auth!.orgId, res, 'AccessRequest')) return;
  if (item.status !== 'approved') {
    sendError(res, 400, 'APPROVAL_REQUIRED', 'Access request must be approved before provisioning.');
    return;
  }
  const updated = await appReq.store.update<AccessRequest>('AccessRequests', item.ROWID, {
    status: 'provisioned',
    provisioned_by: appReq.auth!.userId,
  });
  await recordAudit(appReq.store, {
    orgId: appReq.auth!.orgId,
    actorId: appReq.auth!.userId,
    actorEmail: appReq.auth!.email,
    action: 'access.provisioned',
    resourceType: 'AccessRequest',
    resourceId: item.ROWID,
  });
  sendSuccess(res, updated);
});

governanceRouter.get('/lifecycle-workflows', requirePermission('users:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<LifecycleWorkflow>('LifecycleWorkflows', appReq.auth!.orgId));
});

governanceRouter.post(
  '/lifecycle-workflows',
  requirePermission('org:manage'),
  validateBody(
    z.object({
      workflow_type: z.enum(['onboarding', 'offboarding']),
      employee_name: z.string().trim().min(2).max(120),
      employee_email: z.string().trim().email(),
      department_id: z.string().optional().default(''),
      target_date: z.string().min(4),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const checklist =
      req.body.workflow_type === 'onboarding'
        ? [
            { step: 'Create Directory & SSO Account', done: false },
            { step: 'Assign Workstation Hardware', done: false },
            { step: 'Provision Core Software Licenses', done: false },
            { step: 'Enable MFA & Security Orientation', done: false },
          ]
        : [
            { step: 'Revoke Active Sessions & SSO Tokens', done: false },
            { step: 'Deactivate Application Permissions', done: false },
            { step: 'Reclaim Assigned Hardware Assets', done: false },
            { step: 'Archive Mailbox & Audit Closure', done: false },
          ];
    const wf = await appReq.store.insert('LifecycleWorkflows', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      checklist_json: JSON.stringify(checklist),
      status: 'in_progress',
    });
    sendSuccess(res, wf, 201);
  }
);

governanceRouter.patch(
  '/lifecycle-workflows/:id',
  requirePermission('access:provision'),
  validateBody(z.object({ checklist_json: z.string(), status: z.enum(['pending', 'in_progress', 'completed']) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const wf = await appReq.store.findById<LifecycleWorkflow>('LifecycleWorkflows', String(req.params.id));
    if (!assertTenantRow(wf, appReq.auth!.orgId, res, 'LifecycleWorkflow')) return;
    sendSuccess(res, await appReq.store.update('LifecycleWorkflows', wf.ROWID, req.body));
  }
);

governanceRouter.get('/changes', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<ChangeRequest>('ChangeRequests', appReq.auth!.orgId));
});

governanceRouter.post(
  '/changes',
  requirePermission('changes:create'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(200),
      change_type: z.enum(['standard', 'normal', 'emergency']),
      risk_level: z.enum(['low', 'medium', 'high']),
      impact_analysis: z.string().trim().min(5).max(3000),
      implementation_plan: z.string().trim().min(5).max(3000),
      rollback_plan: z.string().trim().min(5).max(3000),
      scheduled_start: z.string().optional().default(''),
      scheduled_end: z.string().optional().default(''),
      affected_service_ids: z.array(z.string()).optional().default([]),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const existing = await appReq.store.list('ChangeRequests', appReq.auth!.orgId);
    const chg = await appReq.store.insert('ChangeRequests', {
      org_id: appReq.auth!.orgId,
      change_number: `CHG-${String(101 + existing.length).padStart(4, '0')}`,
      title: req.body.title,
      change_type: req.body.change_type,
      risk_level: req.body.risk_level,
      impact_analysis: req.body.impact_analysis,
      implementation_plan: req.body.implementation_plan,
      rollback_plan: req.body.rollback_plan,
      status: req.body.change_type === 'standard' ? 'approved' : 'pending_approval',
      requester_id: appReq.auth!.userId,
      scheduled_start: req.body.scheduled_start,
      scheduled_end: req.body.scheduled_end,
      affected_service_ids_json: JSON.stringify(req.body.affected_service_ids),
    });

    if (req.body.change_type !== 'standard') {
      await appReq.store.insert('Approvals', {
        org_id: appReq.auth!.orgId,
        entity_type: 'change',
        entity_id: chg.ROWID,
        entity_title: `${chg.change_number}: ${chg.title}`,
        step_order: 1,
        approver_role: 'it_manager',
        decision: 'pending',
      });
    }
    sendSuccess(res, chg, 201);
  }
);

governanceRouter.patch(
  '/changes/:id',
  requirePermission('changes:create'),
  validateBody(
    z.object({
      status: z
        .enum(['draft', 'pending_approval', 'approved', 'scheduled', 'implemented', 'rolled_back', 'rejected'])
        .optional(),
      post_impl_review: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const chg = await appReq.store.findById<ChangeRequest>('ChangeRequests', String(req.params.id));
    if (!assertTenantRow(chg, appReq.auth!.orgId, res, 'ChangeRequest')) return;
    if (req.body.status === 'approved' && !hasPermission(appReq.auth!.role, 'changes:approve')) {
      sendError(res, 403, 'FORBIDDEN', 'Missing changes:approve permission.');
      return;
    }
    sendSuccess(res, await appReq.store.update('ChangeRequests', chg.ROWID, req.body));
  }
);

governanceRouter.get('/changes/:id/impact', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  const chg = await appReq.store.findById<ChangeRequest>('ChangeRequests', String(req.params.id));
  if (!assertTenantRow(chg, appReq.auth!.orgId, res, 'ChangeRequest')) return;
  const rels = await appReq.store.list<CMDBRelationship>('CMDBRelationships', appReq.auth!.orgId);
  const serviceIds = JSON.parse(chg.affected_service_ids_json || '[]') as string[];
  const analyses = serviceIds.map((id) => analyzeCmdbBlastRadius(id, rels));
  const totalScore = analyses.reduce((sum, a) => sum + a.blast_radius_score, 0);
  sendSuccess(res, { change_id: chg.ROWID, total_blast_radius_score: totalScore, analyses });
});

governanceRouter.get('/approvals', async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<ApprovalRecord>('Approvals', appReq.auth!.orgId));
});

governanceRouter.post(
  '/approvals/:id/decide',
  validateBody(z.object({ decision: z.enum(['approved', 'rejected']), reason: z.string().trim().max(500).optional().default('') })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const approval = await appReq.store.findById<ApprovalRecord>('Approvals', String(req.params.id));
    if (!assertTenantRow(approval, appReq.auth!.orgId, res, 'Approval')) return;

    const permMap = {
      change: 'changes:approve',
      access: 'access:approve',
      procurement: 'procurement:approve',
      service_request: 'access:approve',
    } as const;
    const needed = permMap[approval.entity_type];
    if (!hasPermission(appReq.auth!.role, needed)) {
      sendError(res, 403, 'FORBIDDEN', `Missing permission ${needed} to decide this approval.`);
      return;
    }

    const updated = await appReq.store.update<ApprovalRecord>('Approvals', approval.ROWID, {
      decision: req.body.decision,
      decision_reason: req.body.reason,
      approver_user_id: appReq.auth!.userId,
      decided_at: new Date().toISOString(),
    });

    const entityStatus = req.body.decision === 'approved' ? 'approved' : 'rejected';
    if (approval.entity_type === 'change') {
      await appReq.store.update('ChangeRequests', approval.entity_id, { status: entityStatus });
    } else if (approval.entity_type === 'access') {
      await appReq.store.update('AccessRequests', approval.entity_id, { status: entityStatus });
    } else if (approval.entity_type === 'procurement') {
      await appReq.store.update('PurchaseRequests', approval.entity_id, { status: entityStatus });
    }

    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: `approval.${req.body.decision}`,
      resourceType: approval.entity_type,
      resourceId: approval.entity_id,
      details: { reason: req.body.reason },
    });

    sendSuccess(res, updated);
  }
);

governanceRouter.get('/kb', requirePermission('kb:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const rows = await appReq.store.list<KnowledgeArticle>('KnowledgeArticles', appReq.auth!.orgId);
  if (hasPermission(appReq.auth!.role, 'kb:manage')) {
    sendSuccess(res, rows);
    return;
  }
  sendSuccess(res, rows.filter((a) => a.status === 'published'));
});

governanceRouter.post(
  '/kb',
  requirePermission('kb:manage'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(200),
      category: z.enum(['troubleshooting', 'faq', 'sop', 'policy']),
      content_md: z.string().trim().min(10).max(20000),
      tags: z.array(z.string()).optional().default([]),
      status: z.enum(['draft', 'in_review', 'published']).default('draft'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const article = await appReq.store.insert('KnowledgeArticles', {
      org_id: appReq.auth!.orgId,
      title: req.body.title,
      category: req.body.category,
      content_md: req.body.content_md,
      tags_json: JSON.stringify(req.body.tags),
      status: req.body.status,
      version: 1,
      version_history_json: JSON.stringify([{ version: 1, updated_at: new Date().toISOString(), by: appReq.auth!.email }]),
      author_id: appReq.auth!.userId,
      helpful_count: 0,
      not_helpful_count: 0,
    });
    sendSuccess(res, article, 201);
  }
);

governanceRouter.patch(
  '/kb/:id',
  requirePermission('kb:manage'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(200).optional(),
      content_md: z.string().trim().min(10).optional(),
      status: z.enum(['draft', 'in_review', 'published', 'archived']).optional(),
      improvement_notes: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const art = await appReq.store.findById<KnowledgeArticle>('KnowledgeArticles', String(req.params.id));
    if (!assertTenantRow(art, appReq.auth!.orgId, res, 'KnowledgeArticle')) return;
    const history = JSON.parse(art.version_history_json || '[]') as unknown[];
    const nextVersion = (art.version || 1) + 1;
    history.push({ version: nextVersion, updated_at: new Date().toISOString(), by: appReq.auth!.email });
    sendSuccess(
      res,
      await appReq.store.update('KnowledgeArticles', art.ROWID, {
        ...req.body,
        version: nextVersion,
        version_history_json: JSON.stringify(history),
        reviewer_id: req.body.status === 'published' ? appReq.auth!.userId : art.reviewer_id,
      })
    );
  }
);

governanceRouter.post(
  '/kb/:id/feedback',
  requirePermission('kb:read'),
  validateBody(z.object({ helpful: z.boolean() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const art = await appReq.store.findById<KnowledgeArticle>('KnowledgeArticles', String(req.params.id));
    if (!assertTenantRow(art, appReq.auth!.orgId, res, 'KnowledgeArticle')) return;
    sendSuccess(
      res,
      await appReq.store.update('KnowledgeArticles', art.ROWID, {
        helpful_count: req.body.helpful ? (art.helpful_count || 0) + 1 : art.helpful_count,
        not_helpful_count: !req.body.helpful ? (art.not_helpful_count || 0) + 1 : art.not_helpful_count,
      })
    );
  }
);

governanceRouter.get('/remote-sessions', async (req, res) => {
  const appReq = req as AppRequest;
  const rows = await appReq.store.list<RemoteSession>('RemoteSessions', appReq.auth!.orgId);
  if (hasPermission(appReq.auth!.role, 'remote:manage')) {
    sendSuccess(res, rows);
    return;
  }
  sendSuccess(res, rows.filter((s) => s.requester_id === appReq.auth!.userId));
});

governanceRouter.post(
  '/remote-sessions',
  requirePermission('tickets:create'),
  validateBody(z.object({ ticket_id: z.string().min(1), notes: z.string().max(500).optional().default('') })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ticket = await appReq.store.findById<Ticket>('Tickets', req.body.ticket_id);
    if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
    const session = await appReq.store.insert('RemoteSessions', {
      org_id: appReq.auth!.orgId,
      ticket_id: ticket.ROWID,
      requester_id: ticket.requester_id,
      technician_id: hasPermission(appReq.auth!.role, 'remote:manage') ? appReq.auth!.userId : '',
      provider: process.env.ZOHO_ASSIST_ORG_ID ? 'zoho_assist' : 'internal_session',
      external_session_ref: `RSA-${Date.now().toString(36).toUpperCase()}`,
      user_consent: false,
      status: 'requested',
      notes: req.body.notes,
    });
    if (ticket.requester_id !== appReq.auth!.userId) {
      await notifyUser(appReq.store, {
        orgId: appReq.auth!.orgId,
        userId: ticket.requester_id,
        type: 'ticket',
        title: 'Remote Support Consent Requested',
        message: `Technician requested remote support for ${ticket.ticket_number}.`,
        entityType: 'remote_session',
        entityId: session.ROWID,
      });
    }
    sendSuccess(res, session, 201);
  }
);

governanceRouter.post(
  '/remote-sessions/:id/consent',
  validateBody(z.object({ granted: z.boolean() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const session = await appReq.store.findById<RemoteSession>('RemoteSessions', String(req.params.id));
    if (!assertTenantRow(session, appReq.auth!.orgId, res, 'RemoteSession')) return;
    if (session.requester_id !== appReq.auth!.userId) {
      sendError(res, 403, 'FORBIDDEN', 'Only the end user may grant remote support consent.');
      return;
    }
    sendSuccess(
      res,
      await appReq.store.update('RemoteSessions', session.ROWID, {
        user_consent: req.body.granted,
        consent_at: new Date().toISOString(),
        status: req.body.granted ? 'consented' : 'cancelled',
      })
    );
  }
);

governanceRouter.get('/maintenance', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<MaintenanceSchedule>('MaintenanceSchedules', appReq.auth!.orgId));
});

governanceRouter.post(
  '/maintenance',
  requirePermission('maintenance:manage'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(160),
      target_type: z.enum(['server', 'network', 'asset', 'service']),
      target_id: z.string().min(1),
      frequency: z.enum(['one_time', 'weekly', 'monthly', 'quarterly']),
      next_due_at: z.string().min(4),
      checklist: z.array(z.string()).default(['Pre-check backup', 'Execute task', 'Verify health']),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('MaintenanceSchedules', {
      org_id: appReq.auth!.orgId,
      title: req.body.title,
      target_type: req.body.target_type,
      target_id: req.body.target_id,
      frequency: req.body.frequency,
      next_due_at: req.body.next_due_at,
      assigned_to: appReq.auth!.userId,
      checklist_json: JSON.stringify(req.body.checklist.map((c: string) => ({ item: c, done: false }))),
      status: 'scheduled',
    });
    sendSuccess(res, row, 201);
  }
);

governanceRouter.get('/vendors', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<Vendor>('Vendors', appReq.auth!.orgId));
});

governanceRouter.post(
  '/vendors',
  requirePermission('vendors:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(120),
      contact_name: z.string().trim().min(2).max(120),
      contact_email: z.string().trim().email(),
      category: z.string().trim().min(2).max(80),
      performance_score: z.number().min(0).max(5).default(4.5),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(
      res,
      await appReq.store.insert('Vendors', { org_id: appReq.auth!.orgId, ...req.body, status: 'active' }),
      201
    );
  }
);

governanceRouter.get('/contracts', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<Contract>('Contracts', appReq.auth!.orgId));
});

governanceRouter.post(
  '/contracts',
  requirePermission('vendors:manage'),
  validateBody(
    z.object({
      vendor_id: z.string().min(1),
      contract_number: z.string().trim().min(2).max(60),
      title: z.string().trim().min(2).max(140),
      start_date: z.string().min(4),
      end_date: z.string().min(4),
      annual_value: z.number().min(0),
      sla_terms: z.string().trim().max(1000).default(''),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(
      res,
      await appReq.store.insert('Contracts', { org_id: appReq.auth!.orgId, ...req.body, status: 'active' }),
      201
    );
  }
);

governanceRouter.get('/procurement', requirePermission('procurement:request'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<PurchaseRequest>('PurchaseRequests', appReq.auth!.orgId));
});

governanceRouter.post(
  '/procurement',
  requirePermission('procurement:request'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(160),
      item_type: z.enum(['hardware', 'software', 'network', 'service']),
      quantity: z.number().int().min(1),
      estimated_cost: z.number().min(0),
      vendor_id: z.string().optional().default(''),
      quote_ref: z.string().trim().max(100).optional().default(''),
      justification: z.string().trim().min(3).max(1000),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const existing = await appReq.store.list('PurchaseRequests', appReq.auth!.orgId);
    const pr = await appReq.store.insert('PurchaseRequests', {
      org_id: appReq.auth!.orgId,
      pr_number: `PR-${String(101 + existing.length).padStart(4, '0')}`,
      ...req.body,
      requester_id: appReq.auth!.userId,
      status: 'pending_approval',
    });
    await appReq.store.insert('Approvals', {
      org_id: appReq.auth!.orgId,
      entity_type: 'procurement',
      entity_id: pr.ROWID,
      entity_title: `${pr.pr_number}: ${pr.title} ($${req.body.estimated_cost})`,
      step_order: 1,
      approver_role: 'procurement_manager',
      decision: 'pending',
    });
    sendSuccess(res, pr, 201);
  }
);
