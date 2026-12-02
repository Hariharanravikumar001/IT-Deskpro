import { Router } from 'express';
import { z } from 'zod';
import type {
  Asset,
  AuditLog,
  AutomationRule,
  CMDBRelationship,
  ChangeRequest,
  ITService,
  IncidentRecord,
  IntegrationConfig,
  KnowledgeArticle,
  KnownError,
  MonitoringEvent,
  NotificationItem,
  ProblemRecord,
  ServerRecord,
  SupportAppointment,
  Ticket,
  TicketComment,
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
import {
  analyzeTicketWithAI,
  buildResolutionSummary,
  draftKnowledgeFromTicket,
  generateRcaAssistant,
  handleVirtualAssistantQuery,
  runTroubleshootingCopilot,
} from '../services/aiService';
import { notifyUser, recordAudit } from '../services/auditService';
import { computeEmployeeExperience, computeServiceScorecards } from '../services/enterpriseOpsService';
import { predictSlaRisks } from '../services/slaEngine';
import { ALL_ZOHO_PROVIDERS, dispatchCliqWebhookIfConfigured, evaluateIntegrationHealth } from '../services/zohoAdapters';
import { escapeCsvCell } from '../utils/crypto';

export const opsAdminRouter = Router();
opsAdminRouter.use(requireAuth());

opsAdminRouter.get('/notifications', async (req, res) => {
  const appReq = req as AppRequest;
  const rows = await appReq.store.list<NotificationItem>('Notifications', appReq.auth!.orgId, {
    filter: { user_id: appReq.auth!.userId },
  });
  sendSuccess(res, rows);
});

opsAdminRouter.patch('/notifications/:id/read', async (req, res) => {
  const appReq = req as AppRequest;
  const note = await appReq.store.findById<NotificationItem>('Notifications', String(req.params.id));
  if (!assertTenantRow(note, appReq.auth!.orgId, res, 'Notification')) return;
  sendSuccess(res, await appReq.store.update('Notifications', note.ROWID, { is_read: true }));
});

opsAdminRouter.get('/analytics/overview', requirePermission('analytics:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const orgId = appReq.auth!.orgId;
  const tickets = await appReq.store.list<Ticket>('Tickets', orgId);
  const assets = await appReq.store.list<Asset>('Assets', orgId);
  const incidents = await appReq.store.list<IncidentRecord>('Incidents', orgId);

  const byStatus: Record<string, number> = {};
  const byPriority: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  let breached = 0;

  for (const t of tickets) {
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;
    byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
    byCategory[t.category] = (byCategory[t.category] || 0) + 1;
    if (t.sla_breached) breached += 1;
  }

  const slaCompliancePct =
    tickets.length === 0 ? 100 : Math.round(((tickets.length - breached) / tickets.length) * 100);

  sendSuccess(res, {
    total_tickets: tickets.length,
    open_tickets: tickets.filter((t) => !['resolved', 'closed'].includes(t.status)).length,
    major_incidents: incidents.filter((i) => i.is_major_incident).length,
    sla_breached_count: breached,
    sla_compliance_pct: slaCompliancePct,
    total_assets: assets.length,
    by_status: byStatus,
    by_priority: byPriority,
    by_category: byCategory,
  });
});

opsAdminRouter.get('/analytics/service-health', async (req, res) => {
  const appReq = req as AppRequest;
  const orgId = appReq.auth!.orgId;
  const services = await appReq.store.list<ITService>('Services', orgId);
  const servers = await appReq.store.list<ServerRecord>('Servers', orgId);
  const integrations = await appReq.store.list<IntegrationConfig>('IntegrationConfigurations', orgId);
  const events = await appReq.store.list<MonitoringEvent>('MonitoringEvents', orgId);
  const slaRisks = await predictSlaRisks(appReq.store, orgId, false);

  const integrationHealth = ALL_ZOHO_PROVIDERS.map((provider) =>
    evaluateIntegrationHealth(
      provider,
      integrations.find((i) => i.provider === provider)
    )
  );

  sendSuccess(res, {
    services,
    servers_summary: {
      total: servers.length,
      healthy: servers.filter((s) => s.status === 'healthy').length,
      degraded: servers.filter((s) => s.status === 'degraded').length,
      offline: servers.filter((s) => s.status === 'offline').length,
    },
    open_monitoring_events: events.filter((e) => e.status === 'open').length,
    predictive_sla_risks: slaRisks,
    integrations: integrationHealth,
    telemetry_note: 'Metrics are derived from live Catalyst Data Store records and configured integration adapters.',
  });
});

opsAdminRouter.get('/audit-logs', requirePermission('audit:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<AuditLog>('AuditLogs', appReq.auth!.orgId));
});

opsAdminRouter.get('/audit-logs/export', requirePermission('audit:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const logs = await appReq.store.list<AuditLog>('AuditLogs', appReq.auth!.orgId);
  const header = ['ROWID', 'CREATEDTIME', 'actor_email', 'action', 'resource_type', 'resource_id', 'details_json'];
  const lines = [
    header.join(','),
    ...logs.map((l) =>
      [l.ROWID, l.CREATEDTIME, l.actor_email, l.action, l.resource_type, l.resource_id, l.details_json]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="itdesk-audit-logs.csv"');
  res.send(lines.join('\n'));
});

opsAdminRouter.post(
  '/ai/analyze-ticket',
  requirePermission('ai:review'),
  validateBody(z.object({ title: z.string().min(2), description: z.string().min(2) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const tickets = await appReq.store.list<Ticket>('Tickets', appReq.auth!.orgId);
    const articles = await appReq.store.list<KnowledgeArticle>('KnowledgeArticles', appReq.auth!.orgId);
    sendSuccess(res, analyzeTicketWithAI(req.body.title, req.body.description, tickets, articles));
  }
);

opsAdminRouter.post(
  '/ai/draft-resolution',
  requirePermission('ai:review'),
  validateBody(z.object({ ticket_id: z.string().min(1) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ticket = await appReq.store.findById<Ticket>('Tickets', req.body.ticket_id);
    if (!assertTenantRow(ticket, appReq.auth!.orgId, res, 'Ticket')) return;
    const comments = await appReq.store.list('TicketComments', appReq.auth!.orgId, {
      filter: { ticket_id: ticket.ROWID },
    });
    sendSuccess(res, {
      summary: buildResolutionSummary(ticket, comments.length),
      requires_human_review: true,
    });
  }
);

// #2 AI Root Cause Analysis Assistant
opsAdminRouter.post(
  '/ai/root-cause',
  requirePermission('ai:review'),
  validateBody(z.object({ problem_id: z.string().optional(), summary: z.string().min(3).optional() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const orgId = appReq.auth!.orgId;
    let summaryText = req.body.summary || '';
    if (req.body.problem_id) {
      const prb = await appReq.store.findById<ProblemRecord>('Problems', req.body.problem_id);
      if (!assertTenantRow(prb, orgId, res, 'Problem')) return;
      summaryText = `${prb.title} ${prb.description} ${prb.root_cause || ''}`;
    }
    const [changes, cmdb, knownErrors] = await Promise.all([
      appReq.store.list<ChangeRequest>('ChangeRequests', orgId),
      appReq.store.list<CMDBRelationship>('CMDBRelationships', orgId),
      appReq.store.list<KnownError>('KnownErrors', orgId),
    ]);
    const draft = generateRcaAssistant({
      problemId: req.body.problem_id,
      summaryText: summaryText || 'Service degradation investigation',
      changes,
      cmdb,
      knownErrors,
    });
    await recordAudit(appReq.store, {
      orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'ai.rca_drafted',
      resourceType: 'Problem',
      resourceId: req.body.problem_id || 'ad-hoc',
    });
    sendSuccess(res, draft);
  }
);

// #3 AI Troubleshooting Copilot
opsAdminRouter.post(
  '/ai/copilot',
  requirePermission('ai:review'),
  validateBody(z.object({ ticket_id: z.string().min(1), question: z.string().min(2).max(1000) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const orgId = appReq.auth!.orgId;
    const ticket = await appReq.store.findById<Ticket>('Tickets', req.body.ticket_id);
    if (!assertTenantRow(ticket, orgId, res, 'Ticket')) return;
    const [comments, articles, knownErrors] = await Promise.all([
      appReq.store.list<TicketComment>('TicketComments', orgId, { filter: { ticket_id: ticket.ROWID } }),
      appReq.store.list<KnowledgeArticle>('KnowledgeArticles', orgId),
      appReq.store.list<KnownError>('KnownErrors', orgId),
    ]);
    sendSuccess(
      res,
      runTroubleshootingCopilot({ ticket, comments, question: req.body.question, articles, knownErrors })
    );
  }
);

// #5 AI Knowledge Article Generation (always draft, human review required)
opsAdminRouter.post(
  '/ai/generate-kb',
  requirePermission('kb:manage'),
  validateBody(z.object({ ticket_id: z.string().min(1), save_draft: z.boolean().optional().default(false) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const orgId = appReq.auth!.orgId;
    const ticket = await appReq.store.findById<Ticket>('Tickets', req.body.ticket_id);
    if (!assertTenantRow(ticket, orgId, res, 'Ticket')) return;
    const comments = await appReq.store.list<TicketComment>('TicketComments', orgId, {
      filter: { ticket_id: ticket.ROWID },
    });
    const draft = draftKnowledgeFromTicket(ticket, comments);
    if (req.body.save_draft) {
      const saved = await appReq.store.insert('KnowledgeArticles', {
        org_id: orgId,
        title: draft.title,
        category: draft.category,
        content_md: draft.content_md,
        tags_json: JSON.stringify([ticket.category]),
        status: 'draft',
        version: 1,
        version_history_json: JSON.stringify([{ version: 1, updated_at: new Date().toISOString(), by: appReq.auth!.email }]),
        author_id: appReq.auth!.userId,
        helpful_count: 0,
        not_helpful_count: 0,
      });
      sendSuccess(res, { draft, saved_article: saved }, 201);
      return;
    }
    sendSuccess(res, { draft });
  }
);

// #14 Conversational IT Virtual Assistant (strictly user/tenant-scoped)
opsAdminRouter.post(
  '/assistant/chat',
  validateBody(z.object({ message: z.string().trim().min(1).max(1000) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const orgId = appReq.auth!.orgId;
    const [allTickets, articles, services, appointments] = await Promise.all([
      appReq.store.list<Ticket>('Tickets', orgId),
      appReq.store.list<KnowledgeArticle>('KnowledgeArticles', orgId),
      appReq.store.list<ITService>('Services', orgId),
      appReq.store.list<SupportAppointment>('SupportAppointments', orgId),
    ]);
    const userTickets = allTickets.filter((t) => t.requester_id === appReq.auth!.userId);
    const userAppts = appointments.filter((a) => a.requester_id === appReq.auth!.userId);
    sendSuccess(
      res,
      handleVirtualAssistantQuery({
        message: req.body.message,
        userTickets,
        articles,
        services,
        appointments: userAppts,
      })
    );
  }
);

// #8 Event-to-Incident Automation
opsAdminRouter.get('/events', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<MonitoringEvent>('MonitoringEvents', appReq.auth!.orgId));
});

opsAdminRouter.post(
  '/events/ingest',
  requirePermission('servers:manage', 'network:manage', 'incidents:major', 'automation:manage'),
  validateBody(
    z.object({
      source: z.string().trim().min(2).max(80),
      ci_type: z.enum(['server', 'network', 'service', 'asset']),
      ci_id: z.string().min(1),
      severity: z.enum(['info', 'warning', 'high', 'critical']),
      metric_name: z.string().trim().min(1).max(100),
      message: z.string().trim().min(3).max(1000),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const orgId = appReq.auth!.orgId;
    const existingOpen = await appReq.store.list<MonitoringEvent>('MonitoringEvents', orgId, {
      filter: { ci_id: req.body.ci_id, status: 'open' },
    });

    if (existingOpen.length > 0 && existingOpen[0].linked_ticket_id) {
      const correlated = await appReq.store.insert('MonitoringEvents', {
        org_id: orgId,
        ...req.body,
        status: 'correlated',
        linked_ticket_id: existingOpen[0].linked_ticket_id,
        occurred_at: new Date().toISOString(),
      });
      sendSuccess(res, { event: correlated, auto_created_ticket: null, correlated_to: existingOpen[0].linked_ticket_id }, 201);
      return;
    }

    let linkedTicketId = '';
    let autoCreatedTicket = null;
    if (req.body.severity === 'high' || req.body.severity === 'critical') {
      const existingTickets = await appReq.store.list<Ticket>('Tickets', orgId);
      const ticketNumber = `INC-${String(1001 + existingTickets.length).padStart(4, '0')}`;
      autoCreatedTicket = await appReq.store.insert('Tickets', {
        org_id: orgId,
        ticket_number: ticketNumber,
        title: `[Auto-Alert] ${req.body.source}: ${req.body.metric_name}`,
        description: req.body.message,
        ticket_type: req.body.ci_type === 'network' ? 'network' : 'incident',
        category: req.body.ci_type === 'network' ? 'Network & Connectivity' : 'Server & Infrastructure',
        priority: req.body.severity === 'critical' ? 'critical' : 'high',
        severity: req.body.severity === 'critical' ? 'sev1' : 'sev2',
        status: 'triaged',
        requester_id: appReq.auth!.userId,
        service_id: req.body.ci_type === 'service' ? req.body.ci_id : '',
        sla_breached: false,
      });
      linkedTicketId = autoCreatedTicket.ROWID;
      await appReq.store.insert('Incidents', {
        org_id: orgId,
        ticket_id: linkedTicketId,
        impact: req.body.severity === 'critical' ? 'enterprise' : 'high',
        urgency: req.body.severity === 'critical' ? 'critical' : 'high',
        is_major_incident: req.body.severity === 'critical',
        commander_id: appReq.auth!.userId,
        business_impact_summary: `Auto-generated from ${req.body.source} event (${req.body.metric_name})`,
      });
      await dispatchCliqWebhookIfConfigured(
        `Monitoring Alert (${req.body.severity.toUpperCase()})`,
        `${ticketNumber}: ${req.body.message}`
      );
    }

    const evt = await appReq.store.insert('MonitoringEvents', {
      org_id: orgId,
      ...req.body,
      status: 'open',
      linked_ticket_id: linkedTicketId,
      occurred_at: new Date().toISOString(),
    });
    sendSuccess(res, { event: evt, auto_created_ticket: autoCreatedTicket }, 201);
  }
);

opsAdminRouter.post('/events/:id/acknowledge', requirePermission('tickets:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const evt = await appReq.store.findById<MonitoringEvent>('MonitoringEvents', String(req.params.id));
  if (!assertTenantRow(evt, appReq.auth!.orgId, res, 'MonitoringEvent')) return;
  sendSuccess(res, await appReq.store.update('MonitoringEvents', evt.ROWID, { status: 'acknowledged' }));
});

// #15 Employee Experience Scoring & #28 IT Service Performance Scorecards
opsAdminRouter.get('/analytics/experience', requirePermission('analytics:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const [tickets, articles] = await Promise.all([
    appReq.store.list<Ticket>('Tickets', appReq.auth!.orgId),
    appReq.store.list<KnowledgeArticle>('KnowledgeArticles', appReq.auth!.orgId),
  ]);
  sendSuccess(res, computeEmployeeExperience(tickets, articles));
});

opsAdminRouter.get('/analytics/service-scorecards', requirePermission('analytics:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const [services, tickets] = await Promise.all([
    appReq.store.list<ITService>('Services', appReq.auth!.orgId),
    appReq.store.list<Ticket>('Tickets', appReq.auth!.orgId),
  ]);
  sendSuccess(res, computeServiceScorecards(services, tickets));
});

opsAdminRouter.get('/automations', requirePermission('automation:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<AutomationRule>('AutomationRules', appReq.auth!.orgId));
});

opsAdminRouter.post(
  '/automations',
  requirePermission('automation:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(3).max(120),
      trigger_event: z.enum([
        'ticket_created',
        'ticket_updated',
        'sla_breach',
        'change_submitted',
        'asset_warranty_expiring',
      ]),
      conditions_json: z.string().default('{}'),
      actions_json: z.string().default('{}'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const rule = await appReq.store.insert('AutomationRules', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      is_active: true,
      execution_count: 0,
    });
    sendSuccess(res, rule, 201);
  }
);

opsAdminRouter.patch(
  '/automations/:id',
  requirePermission('automation:manage'),
  validateBody(z.object({ is_active: z.boolean() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const rule = await appReq.store.findById<AutomationRule>('AutomationRules', String(req.params.id));
    if (!assertTenantRow(rule, appReq.auth!.orgId, res, 'AutomationRule')) return;
    sendSuccess(res, await appReq.store.update('AutomationRules', rule.ROWID, { is_active: req.body.is_active }));
  }
);

opsAdminRouter.get('/integrations', requirePermission('integrations:manage'), async (req, res) => {
  const appReq = req as AppRequest;
  const configs = await appReq.store.list<IntegrationConfig>('IntegrationConfigurations', appReq.auth!.orgId);
  const result = ALL_ZOHO_PROVIDERS.map((provider) => {
    const cfg = configs.find((c) => c.provider === provider);
    const health = evaluateIntegrationHealth(provider, cfg);
    return {
      ...(cfg || {
        ROWID: provider,
        org_id: appReq.auth!.orgId,
        provider,
        is_enabled: false,
        config_json: '{}',
      }),
      ...health,
    };
  });
  sendSuccess(res, result);
});

opsAdminRouter.patch(
  '/integrations/:provider',
  requirePermission('integrations:manage'),
  validateBody(z.object({ is_enabled: z.boolean(), config_json: z.string().optional() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const provider = String(req.params.provider) as IntegrationConfig['provider'];
    const configs = await appReq.store.list<IntegrationConfig>('IntegrationConfigurations', appReq.auth!.orgId, {
      filter: { provider },
    });
    const existing = configs[0];
    const health = evaluateIntegrationHealth(provider, {
      ROWID: existing?.ROWID || '',
      org_id: appReq.auth!.orgId,
      provider,
      is_enabled: req.body.is_enabled,
      status: 'not_configured',
      config_json: req.body.config_json || '{}',
    });

    let saved;
    if (existing) {
      saved = await appReq.store.update<IntegrationConfig>('IntegrationConfigurations', existing.ROWID, {
        is_enabled: req.body.is_enabled,
        status: health.status,
        config_json: req.body.config_json ?? existing.config_json,
        last_checked_at: new Date().toISOString(),
        last_error: health.status === 'connected' ? '' : health.message,
      });
    } else {
      saved = await appReq.store.insert('IntegrationConfigurations', {
        org_id: appReq.auth!.orgId,
        provider,
        is_enabled: req.body.is_enabled,
        status: health.status,
        config_json: req.body.config_json || '{}',
        last_checked_at: new Date().toISOString(),
        last_error: health.status === 'connected' ? '' : health.message,
      });
    }

    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'integration.updated',
      resourceType: 'Integration',
      resourceId: provider,
      details: { is_enabled: req.body.is_enabled, status: health.status },
    });

    sendSuccess(res, { ...saved, ...health });
  }
);
