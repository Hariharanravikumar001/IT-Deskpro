import { Router } from 'express';
import { z } from 'zod';
import { hasPermission } from '../../../../shared/src/rbac';
import type {
  IncidentRecord,
  KnowledgeArticle,
  KnownError,
  ProblemRecord,
  SLAConfiguration,
  Ticket,
  TicketComment,
  TicketPriority,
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
import { analyzeTicketWithAI } from '../services/aiService';
import { notifyUser, recordAudit } from '../services/auditService';
import { correlateActiveIncidents } from '../services/enterpriseOpsService';
import { computeSlaDeadlines, evaluateTicketSlas, predictSlaRisks, runAutomationRules } from '../services/slaEngine';

export const ticketIncidentRouter = Router();
ticketIncidentRouter.use(requireAuth());

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
]);

async function canAccessTicket(req: AppRequest, ticket: Ticket): Promise<boolean> {
  const auth = req.auth!;
  if (String(ticket.org_id) !== String(auth.orgId)) return false;
  if (hasPermission(auth.role, 'tickets:read_all')) return true;
  if (hasPermission(auth.role, 'tickets:read_dept')) {
    return ticket.requester_id === auth.userId || (Boolean(auth.departmentId) && ticket.department_id === auth.departmentId);
  }
  if (hasPermission(auth.role, 'tickets:read_assigned')) {
    return ticket.assignee_id === auth.userId;
  }
  return ticket.requester_id === auth.userId;
}

ticketIncidentRouter.get('/tickets', async (req, res) => {
  const appReq = req as AppRequest;
  const auth = appReq.auth!;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const priority = typeof req.query.priority === 'string' ? req.query.priority : undefined;
  const search = typeof req.query.q === 'string' ? req.query.q : '';

  let tickets = await appReq.store.list<Ticket>('Tickets', auth.orgId, {
    filter: { ...(status ? { status } : {}), ...(priority ? { priority } : {}) },
    search: search ? { fields: ['ticket_number', 'title', 'description', 'category'], query: search } : undefined,
  });

  if (!hasPermission(auth.role, 'tickets:read_all')) {
    if (hasPermission(auth.role, 'tickets:read_dept')) {
      tickets = tickets.filter(
        (t) => t.requester_id === auth.userId || (Boolean(auth.departmentId) && t.department_id === auth.departmentId)
      );
    } else if (hasPermission(auth.role, 'tickets:read_assigned')) {
      tickets = tickets.filter((t) => t.assignee_id === auth.userId);
    } else {
      tickets = tickets.filter((t) => t.requester_id === auth.userId);
    }
  }

  sendSuccess(res, tickets);
});

ticketIncidentRouter.get('/tickets/duplicates/check', requirePermission('tickets:create'), async (req, res) => {
  const appReq = req as AppRequest;
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const tickets = await appReq.store.list<Ticket>('Tickets', appReq.auth!.orgId);
  const articles = await appReq.store.list<KnowledgeArticle>('KnowledgeArticles', appReq.auth!.orgId);
  const analysis = analyzeTicketWithAI(q, q, tickets, articles);
  sendSuccess(res, analysis.similar_tickets);
});

ticketIncidentRouter.post(
  '/tickets',
  requirePermission('tickets:create'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(200),
      description: z.string().trim().min(3).max(4000),
      ticket_type: z
        .enum(['incident', 'service_request', 'hardware', 'software', 'network', 'access', 'inquiry'])
        .default('service_request'),
      category: z.string().trim().min(2).max(100).default('General IT Support'),
      priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
      severity: z.enum(['sev4', 'sev3', 'sev2', 'sev1']).default('sev3'),
      asset_id: z.string().optional(),
      service_id: z.string().optional(),
      custom_fields_json: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const auth = appReq.auth!;
    const existing = await appReq.store.list<Ticket>('Tickets', auth.orgId);
    const articles = await appReq.store.list<KnowledgeArticle>('KnowledgeArticles', auth.orgId);
    const ai = analyzeTicketWithAI(req.body.title, req.body.description, existing, articles);
    const sla = await computeSlaDeadlines(appReq.store, auth.orgId, req.body.priority as TicketPriority);
    const ticketNumber = `INC-${String(1001 + existing.length).padStart(4, '0')}`;

    const ticket = await appReq.store.insert('Tickets', {
      org_id: auth.orgId,
      ticket_number: ticketNumber,
      title: req.body.title,
      description: req.body.description,
      ticket_type: req.body.ticket_type,
      category: req.body.category,
      priority: req.body.priority,
      severity: req.body.severity,
      status: 'new',
      requester_id: auth.userId,
      department_id: auth.departmentId || '',
      asset_id: req.body.asset_id || '',
      service_id: req.body.service_id || '',
      sla_policy_id: sla.slaPolicyId,
      response_due_at: sla.responseDueAt,
      resolution_due_at: sla.resolutionDueAt,
      sla_breached: false,
      ai_suggestion_json: JSON.stringify(ai),
      custom_fields_json: req.body.custom_fields_json || '{}',
    });

    await appReq.store.insert('TicketHistory', {
      org_id: auth.orgId,
      ticket_id: ticket.ROWID,
      actor_id: auth.userId,
      field_name: 'status',
      old_value: '',
      new_value: 'new',
    });

    await runAutomationRules(appReq.store, auth.orgId, 'ticket_created', ticket as unknown as Ticket);
    await recordAudit(appReq.store, {
      orgId: auth.orgId,
      actorId: auth.userId,
      actorEmail: auth.email,
      action: 'ticket.created',
      resourceType: 'Ticket',
      resourceId: ticket.ROWID,
      details: { ticket_number: ticketNumber, priority: req.body.priority },
    });

    sendSuccess(res, ticket, 201);
  }
);

ticketIncidentRouter.get('/tickets/:id', async (req, res) => {
  const appReq = req as AppRequest;
  const ticket = await appReq.store.findById<Ticket>('Tickets', String(req.params.id));
  if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
  if (!(await canAccessTicket(appReq, ticket))) {
    sendError(res, 403, 'FORBIDDEN', 'You do not have permission to view this ticket.');
    return;
  }

  const allComments = await appReq.store.list<TicketComment>('TicketComments', appReq.auth!.orgId, {
    filter: { ticket_id: ticket.ROWID },
    sortDir: 'asc',
  });
  const canSeeInternal = hasPermission(appReq.auth!.role, 'tickets:manage');
  const comments = canSeeInternal ? allComments : allComments.filter((c) => !c.is_internal);
  const attachments = await appReq.store.list('TicketAttachments', appReq.auth!.orgId, {
    filter: { ticket_id: ticket.ROWID },
  });
  const history = await appReq.store.list('TicketHistory', appReq.auth!.orgId, {
    filter: { ticket_id: ticket.ROWID },
    sortDir: 'asc',
  });

  sendSuccess(res, { ticket, comments, attachments, history });
});

ticketIncidentRouter.patch(
  '/tickets/:id',
  requirePermission('tickets:manage'),
  validateBody(
    z.object({
      status: z
        .enum(['new', 'triaged', 'in_progress', 'pending_user', 'escalated', 'resolved', 'closed', 'reopened'])
        .optional(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      severity: z.enum(['sev4', 'sev3', 'sev2', 'sev1']).optional(),
      assignee_id: z.string().optional(),
      category: z.string().trim().max(100).optional(),
      duplicate_of_ticket_id: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ticket = await appReq.store.findById<Ticket>('Tickets', String(req.params.id));
    if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;

    const patch: Partial<Ticket> = { ...req.body };
    if (!ticket.first_responded_at && (req.body.status === 'in_progress' || req.body.assignee_id)) {
      patch.first_responded_at = new Date().toISOString();
    }
    if (req.body.status === 'resolved' && !ticket.resolved_at) {
      patch.resolved_at = new Date().toISOString();
    }

    const updated = await appReq.store.update<Ticket>('Tickets', ticket.ROWID, patch);
    for (const [k, v] of Object.entries(req.body)) {
      if (v !== undefined && String((ticket as unknown as Record<string, unknown>)[k] ?? '') !== String(v)) {
        await appReq.store.insert('TicketHistory', {
          org_id: appReq.auth!.orgId,
          ticket_id: ticket.ROWID,
          actor_id: appReq.auth!.userId,
          field_name: k,
          old_value: String((ticket as unknown as Record<string, unknown>)[k] ?? ''),
          new_value: String(v),
        });
      }
    }

    if (req.body.assignee_id && req.body.assignee_id !== ticket.assignee_id) {
      await notifyUser(appReq.store, {
        orgId: appReq.auth!.orgId,
        userId: req.body.assignee_id,
        type: 'ticket',
        title: `Assigned: ${ticket.ticket_number}`,
        message: `You have been assigned ticket "${ticket.title}".`,
        entityType: 'ticket',
        entityId: ticket.ROWID,
      });
    }

    if (updated) {
      await runAutomationRules(appReq.store, appReq.auth!.orgId, 'ticket_updated', updated);
    }

    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'ticket.updated',
      resourceType: 'Ticket',
      resourceId: ticket.ROWID,
      details: req.body,
    });

    sendSuccess(res, updated);
  }
);

ticketIncidentRouter.post(
  '/tickets/:id/comments',
  validateBody(z.object({ body: z.string().trim().min(1).max(3000), is_internal: z.boolean().optional().default(false) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ticket = await appReq.store.findById<Ticket>('Tickets', String(req.params.id));
    if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
    if (!(await canAccessTicket(appReq, ticket))) {
      sendError(res, 403, 'FORBIDDEN', 'Cannot comment on this ticket.');
      return;
    }
    const isInternal = Boolean(req.body.is_internal) && hasPermission(appReq.auth!.role, 'tickets:manage');
    const comment = await appReq.store.insert('TicketComments', {
      org_id: appReq.auth!.orgId,
      ticket_id: ticket.ROWID,
      author_id: appReq.auth!.userId,
      author_name: appReq.auth!.email,
      body: req.body.body,
      is_internal: isInternal,
    });
    sendSuccess(res, comment, 201);
  }
);

ticketIncidentRouter.post(
  '/tickets/:id/attachments',
  validateBody(
    z.object({
      file_name: z.string().trim().min(1).max(160),
      mime_type: z.string().trim(),
      content_base64: z.string().min(4),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ticket = await appReq.store.findById<Ticket>('Tickets', String(req.params.id));
    if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
    if (!(await canAccessTicket(appReq, ticket))) {
      sendError(res, 403, 'FORBIDDEN', 'Cannot upload attachment to this ticket.');
      return;
    }
    if (!ALLOWED_ATTACHMENT_MIMES.has(req.body.mime_type)) {
      sendError(res, 400, 'UNSUPPORTED_FILE_TYPE', 'File MIME type is not allowed.');
      return;
    }
    const sizeBytes = Buffer.from(req.body.content_base64, 'base64').byteLength;
    if (sizeBytes > 10 * 1024 * 1024) {
      sendError(res, 400, 'FILE_TOO_LARGE', 'Maximum attachment size is 10 MB.');
      return;
    }

    const safeFileName = req.body.file_name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const bucket = process.env.CATALYST_STRATUS_BUCKET || 'itdesk-attachments';
    const key = `orgs/${appReq.auth!.orgId}/tickets/${ticket.ROWID}/${Date.now()}-${safeFileName}`;
    const uploaded = await appReq.store.putStratusObject(bucket, key, req.body.content_base64, req.body.mime_type);

    const record = await appReq.store.insert('TicketAttachments', {
      org_id: appReq.auth!.orgId,
      ticket_id: ticket.ROWID,
      uploaded_by: appReq.auth!.userId,
      file_name: safeFileName,
      mime_type: req.body.mime_type,
      size_bytes: uploaded.size_bytes,
      stratus_bucket: uploaded.bucket,
      stratus_key: uploaded.key,
    });
    sendSuccess(res, { attachment: record, signed_url: uploaded.signed_url }, 201);
  }
);

ticketIncidentRouter.post('/tickets/:id/escalate', requirePermission('tickets:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const ticket = await appReq.store.findById<Ticket>('Tickets', String(req.params.id));
  if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
  const updated = await appReq.store.update<Ticket>('Tickets', ticket.ROWID, {
    status: 'escalated',
    priority: ticket.priority === 'low' ? 'medium' : ticket.priority === 'medium' ? 'high' : 'critical',
  });
  await appReq.store.insert('TicketHistory', {
    org_id: appReq.auth!.orgId,
    ticket_id: ticket.ROWID,
    actor_id: appReq.auth!.userId,
    field_name: 'status',
    old_value: ticket.status,
    new_value: 'escalated',
  });
  sendSuccess(res, updated);
});

ticketIncidentRouter.post('/tickets/:id/reopen', async (req, res) => {
  const appReq = req as AppRequest;
  const ticket = await appReq.store.findById<Ticket>('Tickets', String(req.params.id));
  if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
  if (!(await canAccessTicket(appReq, ticket))) {
    sendError(res, 403, 'FORBIDDEN', 'Cannot reopen this ticket.');
    return;
  }
  const updated = await appReq.store.update<Ticket>('Tickets', ticket.ROWID, { status: 'reopened' });
  sendSuccess(res, updated);
});

ticketIncidentRouter.post(
  '/tickets/:id/feedback',
  validateBody(z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(500).optional().default('') })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ticket = await appReq.store.findById<Ticket>('Tickets', String(req.params.id));
    if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
    if (ticket.requester_id !== appReq.auth!.userId && !hasPermission(appReq.auth!.role, 'tickets:manage')) {
      sendError(res, 403, 'FORBIDDEN', 'Only the ticket requester can submit experience feedback.');
      return;
    }
    const updated = await appReq.store.update<Ticket>('Tickets', ticket.ROWID, {
      feedback_rating: req.body.rating,
      feedback_comment: req.body.comment,
    });
    sendSuccess(res, updated);
  }
);

ticketIncidentRouter.get('/incidents', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<IncidentRecord>('Incidents', appReq.auth!.orgId));
});

ticketIncidentRouter.post(
  '/incidents',
  requirePermission('tickets:manage'),
  validateBody(
    z.object({
      ticket_id: z.string().min(1),
      impact: z.enum(['low', 'medium', 'high', 'enterprise']),
      urgency: z.enum(['low', 'medium', 'high', 'critical']),
      is_major_incident: z.boolean().default(false),
      bridge_channel: z.string().trim().max(120).optional().default(''),
      business_impact_summary: z.string().trim().min(3).max(2000),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    if (req.body.is_major_incident && !hasPermission(appReq.auth!.role, 'incidents:major')) {
      sendError(res, 403, 'FORBIDDEN', 'Missing incidents:major permission to declare a Major Incident.');
      return;
    }
    const ticket = await appReq.store.findById<Ticket>('Tickets', req.body.ticket_id);
    if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
    const inc = await appReq.store.insert('Incidents', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      commander_id: req.body.is_major_incident ? appReq.auth!.userId : '',
    });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: req.body.is_major_incident ? 'incident.major_declared' : 'incident.created',
      resourceType: 'Incident',
      resourceId: inc.ROWID,
    });
    sendSuccess(res, inc, 201);
  }
);

ticketIncidentRouter.patch(
  '/incidents/:id',
  requirePermission('incidents:major'),
  validateBody(
    z.object({
      is_major_incident: z.boolean().optional(),
      bridge_channel: z.string().optional(),
      business_impact_summary: z.string().optional(),
      verify_resolution: z.boolean().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const inc = await appReq.store.findById<IncidentRecord>('Incidents', String(req.params.id));
    if (!assertTenantRow(inc, appReq.auth!.orgId, res, 'Incident')) return;
    const patch: Partial<IncidentRecord> = {};
    if (req.body.is_major_incident !== undefined) patch.is_major_incident = req.body.is_major_incident;
    if (req.body.bridge_channel !== undefined) patch.bridge_channel = req.body.bridge_channel;
    if (req.body.business_impact_summary !== undefined) patch.business_impact_summary = req.body.business_impact_summary;
    if (req.body.verify_resolution) {
      patch.verified_by = appReq.auth!.userId;
      patch.verified_at = new Date().toISOString();
    }
    sendSuccess(res, await appReq.store.update('Incidents', inc.ROWID, patch));
  }
);

ticketIncidentRouter.get('/problems', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<ProblemRecord>('Problems', appReq.auth!.orgId));
});

ticketIncidentRouter.post(
  '/problems',
  requirePermission('problems:manage'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(200),
      description: z.string().trim().min(3).max(3000),
      root_cause: z.string().trim().max(2000).optional().default(''),
      workaround: z.string().trim().max(2000).optional().default(''),
      related_ticket_ids: z.array(z.string()).optional().default([]),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const existing = await appReq.store.list('Problems', appReq.auth!.orgId);
    const prb = await appReq.store.insert('Problems', {
      org_id: appReq.auth!.orgId,
      problem_number: `PRB-${String(101 + existing.length).padStart(4, '0')}`,
      title: req.body.title,
      description: req.body.description,
      status: 'investigating',
      owner_id: appReq.auth!.userId,
      root_cause: req.body.root_cause,
      workaround: req.body.workaround,
      permanent_fix: '',
      related_ticket_ids_json: JSON.stringify(req.body.related_ticket_ids),
    });
    sendSuccess(res, prb, 201);
  }
);

ticketIncidentRouter.patch(
  '/problems/:id',
  requirePermission('problems:manage'),
  validateBody(
    z.object({
      status: z.enum(['investigating', 'rca_identified', 'known_error', 'resolved', 'closed']).optional(),
      root_cause: z.string().optional(),
      workaround: z.string().optional(),
      permanent_fix: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const prb = await appReq.store.findById<ProblemRecord>('Problems', String(req.params.id));
    if (!assertTenantRow(prb, appReq.auth!.orgId, res, 'Problem')) return;
    sendSuccess(res, await appReq.store.update('Problems', prb.ROWID, req.body));
  }
);

ticketIncidentRouter.get('/known-errors', requirePermission('kb:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<KnownError>('KnownErrors', appReq.auth!.orgId));
});

ticketIncidentRouter.post(
  '/known-errors',
  requirePermission('problems:manage'),
  validateBody(
    z.object({
      problem_id: z.string().min(1),
      title: z.string().trim().min(3).max(200),
      symptoms: z.string().trim().min(3).max(2000),
      workaround: z.string().trim().min(3).max(2000),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ke = await appReq.store.insert('KnownErrors', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      status: 'active',
    });
    sendSuccess(res, ke, 201);
  }
);

ticketIncidentRouter.get('/slas', async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<SLAConfiguration>('SLAConfigurations', appReq.auth!.orgId));
});

ticketIncidentRouter.post(
  '/slas',
  requirePermission('sla:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(120),
      priority: z.enum(['low', 'medium', 'high', 'critical']),
      response_minutes: z.number().int().min(5).max(10080),
      resolution_minutes: z.number().int().min(15).max(43200),
      business_hours_json: z.string().optional().default('{}'),
      holiday_calendar_json: z.string().optional().default('[]'),
      escalation_rules_json: z.string().optional().default('{}'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('SLAConfigurations', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      is_active: true,
    });
    sendSuccess(res, row, 201);
  }
);

ticketIncidentRouter.get('/slas/events', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list('SLAEvents', appReq.auth!.orgId));
});

ticketIncidentRouter.post('/slas/evaluate', requirePermission('sla:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const result = await evaluateTicketSlas(appReq.store, appReq.auth!.orgId);
  sendSuccess(res, result);
});

ticketIncidentRouter.get('/slas/risks', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await predictSlaRisks(appReq.store, appReq.auth!.orgId, false));
});

ticketIncidentRouter.post('/slas/predict', requirePermission('sla:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const risks = await predictSlaRisks(appReq.store, appReq.auth!.orgId, true);
  sendSuccess(res, { at_risk_count: risks.length, risks });
});

ticketIncidentRouter.get('/incidents/correlate', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  const tickets = await appReq.store.list<Ticket>('Tickets', appReq.auth!.orgId);
  sendSuccess(res, correlateActiveIncidents(tickets));
});
