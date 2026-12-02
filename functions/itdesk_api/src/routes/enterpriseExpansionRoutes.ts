import { Router } from 'express';
import { z } from 'zod';
import { hasPermission } from '../../../../shared/src/rbac';
import type {
  AccessCertification,
  Asset,
  AuditEvidenceRecord,
  EngineerProfile,
  EquipmentReservation,
  ITBudget,
  PrivilegedAccessRequest,
  PurchaseRequest,
  Runbook,
  RunbookExecution,
  SecurityIncident,
  SoftwareLicense,
  SupportAppointment,
  Ticket,
  User,
  VulnerabilityRecord,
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

export const enterpriseExpansionRouter = Router();
enterpriseExpansionRouter.use(requireAuth());

// #13 Automated Runbooks
enterpriseExpansionRouter.get('/runbooks', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<Runbook>('Runbooks', appReq.auth!.orgId));
});

enterpriseExpansionRouter.get('/runbooks/executions', requirePermission('tickets:read_all'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<RunbookExecution>('RunbookExecutions', appReq.auth!.orgId));
});

enterpriseExpansionRouter.post(
  '/runbooks',
  requirePermission('automation:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(3).max(140),
      category: z.string().trim().min(2).max(80),
      description: z.string().trim().max(1000).default(''),
      steps: z.array(z.string().min(2)).min(1),
      requires_approval: z.boolean().default(true),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const rb = await appReq.store.insert('Runbooks', {
      org_id: appReq.auth!.orgId,
      name: req.body.name,
      category: req.body.category,
      description: req.body.description,
      steps_json: JSON.stringify(req.body.steps),
      requires_approval: req.body.requires_approval,
      is_active: true,
      execution_count: 0,
    });
    sendSuccess(res, rb, 201);
  }
);

enterpriseExpansionRouter.post(
  '/runbooks/:id/execute',
  requirePermission('runbooks:execute'),
  validateBody(z.object({ target_ref: z.string().trim().min(2).max(120), authorized_by_human: z.boolean() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const rb = await appReq.store.findById<Runbook>('Runbooks', String(req.params.id));
    if (!assertTenantRow(rb, appReq.auth!.orgId, res, 'Runbook')) return;
    if (!req.body.authorized_by_human) {
      sendError(res, 400, 'HUMAN_AUTHORIZATION_REQUIRED', 'Automated runbook execution requires explicit human authorization.');
      return;
    }
    if (
      rb.requires_approval &&
      !hasPermission(appReq.auth!.role, 'changes:approve') &&
      !hasPermission(appReq.auth!.role, 'security:manage')
    ) {
      sendError(res, 403, 'FORBIDDEN', 'Privileged runbook requires approver/security role authorization.');
      return;
    }

    const steps = JSON.parse(rb.steps_json || '[]') as string[];
    const exec = await appReq.store.insert('RunbookExecutions', {
      org_id: appReq.auth!.orgId,
      runbook_id: rb.ROWID,
      runbook_name: rb.name,
      target_ref: req.body.target_ref,
      executed_by: appReq.auth!.userId,
      approved_by: appReq.auth!.userId,
      status: 'completed',
      output_summary: `Executed ${steps.length} verified runbook steps against ${req.body.target_ref}.`,
    });
    await appReq.store.update<Runbook>('Runbooks', rb.ROWID, { execution_count: (rb.execution_count || 0) + 1 });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'runbook.executed',
      resourceType: 'Runbook',
      resourceId: rb.ROWID,
      details: { target_ref: req.body.target_ref },
    });
    sendSuccess(res, exec, 201);
  }
);

// #16 IT Support Appointment Booking
enterpriseExpansionRouter.get('/appointments', async (req, res) => {
  const appReq = req as AppRequest;
  const rows = await appReq.store.list<SupportAppointment>('SupportAppointments', appReq.auth!.orgId);
  if (hasPermission(appReq.auth!.role, 'tickets:read_all')) {
    sendSuccess(res, rows);
    return;
  }
  sendSuccess(res, rows.filter((a) => a.requester_id === appReq.auth!.userId));
});

enterpriseExpansionRouter.post(
  '/appointments',
  requirePermission('tickets:create'),
  validateBody(
    z.object({
      topic: z.string().trim().min(3).max(160),
      mode: z.enum(['in_person', 'remote']),
      scheduled_at: z.string().min(8),
      duration_minutes: z.number().int().min(15).max(120).default(30),
      location_id: z.string().optional().default(''),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const appt = await appReq.store.insert('SupportAppointments', {
      org_id: appReq.auth!.orgId,
      requester_id: appReq.auth!.userId,
      ...req.body,
      status: 'scheduled',
    });
    await notifyUser(appReq.store, {
      orgId: appReq.auth!.orgId,
      userId: appReq.auth!.userId,
      type: 'system',
      title: 'IT Appointment Confirmed',
      message: `Booked ${req.body.mode} session "${req.body.topic}" for ${req.body.scheduled_at}.`,
      entityType: 'appointment',
      entityId: appt.ROWID,
    });
    sendSuccess(res, appt, 201);
  }
);

enterpriseExpansionRouter.patch(
  '/appointments/:id',
  requirePermission('tickets:manage'),
  validateBody(z.object({ status: z.enum(['scheduled', 'completed', 'cancelled']), engineer_id: z.string().optional() })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const appt = await appReq.store.findById<SupportAppointment>('SupportAppointments', String(req.params.id));
    if (!assertTenantRow(appt, appReq.auth!.orgId, res, 'SupportAppointment')) return;
    sendSuccess(res, await appReq.store.update('SupportAppointments', appt.ROWID, req.body));
  }
);

// #17 IT Equipment Reservation
enterpriseExpansionRouter.get('/reservations', async (req, res) => {
  const appReq = req as AppRequest;
  const rows = await appReq.store.list<EquipmentReservation>('EquipmentReservations', appReq.auth!.orgId);
  if (hasPermission(appReq.auth!.role, 'assets:read')) {
    sendSuccess(res, rows);
    return;
  }
  sendSuccess(res, rows.filter((r) => r.requester_id === appReq.auth!.userId));
});

enterpriseExpansionRouter.post(
  '/reservations',
  requirePermission('tickets:create'),
  validateBody(
    z.object({
      asset_id: z.string().min(1),
      start_date: z.string().min(8),
      end_date: z.string().min(8),
      purpose: z.string().trim().min(3).max(400),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const asset = await appReq.store.findById<Asset>('Assets', req.body.asset_id);
    if (!assertTenantRow(asset, appReq.auth!.orgId, res, 'Asset')) return;
    if (req.body.end_date < req.body.start_date) {
      sendError(res, 400, 'INVALID_DATES', 'End date must be on or after start date.');
      return;
    }

    const existing = await appReq.store.list<EquipmentReservation>('EquipmentReservations', appReq.auth!.orgId, {
      filter: { asset_id: asset.ROWID },
    });
    const conflict = existing.find(
      (r) =>
        ['pending', 'approved', 'checked_out'].includes(r.status) &&
        req.body.start_date <= r.end_date &&
        req.body.end_date >= r.start_date
    );
    if (conflict) {
      sendError(res, 409, 'RESERVATION_CONFLICT', 'Selected equipment is already reserved for overlapping dates.');
      return;
    }

    const resv = await appReq.store.insert('EquipmentReservations', {
      org_id: appReq.auth!.orgId,
      asset_id: asset.ROWID,
      asset_label: `${asset.asset_tag} – ${asset.name}`,
      requester_id: appReq.auth!.userId,
      start_date: req.body.start_date,
      end_date: req.body.end_date,
      purpose: req.body.purpose,
      status: 'pending',
    });
    sendSuccess(res, resv, 201);
  }
);

enterpriseExpansionRouter.patch(
  '/reservations/:id',
  requirePermission('assets:manage'),
  validateBody(z.object({ status: z.enum(['pending', 'approved', 'checked_out', 'returned', 'rejected']) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const resv = await appReq.store.findById<EquipmentReservation>('EquipmentReservations', String(req.params.id));
    if (!assertTenantRow(resv, appReq.auth!.orgId, res, 'EquipmentReservation')) return;
    sendSuccess(res, await appReq.store.update('EquipmentReservations', resv.ROWID, req.body));
  }
);

// #19 Privileged Access Management (PAM)
enterpriseExpansionRouter.get(
  '/pam/requests',
  requirePermission('access:request', 'pam:approve', 'audit:read'),
  async (req, res) => {
  const appReq = req as AppRequest;
  const rows = await appReq.store.list<PrivilegedAccessRequest>('PrivilegedAccessRequests', appReq.auth!.orgId);
  if (hasPermission(appReq.auth!.role, 'pam:approve') || hasPermission(appReq.auth!.role, 'audit:read')) {
    sendSuccess(res, rows);
    return;
  }
  sendSuccess(res, rows.filter((r) => r.requester_id === appReq.auth!.userId));
});

enterpriseExpansionRouter.post(
  '/pam/requests',
  requirePermission('access:request'),
  validateBody(
    z.object({
      target_resource: z.string().trim().min(2).max(160),
      privilege_scope: z.string().trim().min(2).max(120),
      duration_minutes: z.number().int().min(15).max(480),
      justification: z.string().trim().min(5).max(1000),
      ticket_id: z.string().optional().default(''),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('PrivilegedAccessRequests', {
      org_id: appReq.auth!.orgId,
      requester_id: appReq.auth!.userId,
      ...req.body,
      status: 'pending_approval',
    });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'pam.requested',
      resourceType: 'PrivilegedAccessRequest',
      resourceId: row.ROWID,
      details: { target_resource: req.body.target_resource, duration_minutes: req.body.duration_minutes },
    });
    sendSuccess(res, row, 201);
  }
);

enterpriseExpansionRouter.post(
  '/pam/requests/:id/decide',
  requirePermission('pam:approve'),
  validateBody(z.object({ decision: z.enum(['approved', 'rejected']) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.findById<PrivilegedAccessRequest>('PrivilegedAccessRequests', String(req.params.id));
    if (!assertTenantRow(row, appReq.auth!.orgId, res, 'PrivilegedAccessRequest')) return;
    if (row.requester_id === appReq.auth!.userId && req.body.decision === 'approved') {
      sendError(res, 403, 'SELF_APPROVAL_DENIED', 'Requester cannot self-approve privileged JIT access.');
      return;
    }

    const patch =
      req.body.decision === 'approved'
        ? {
            status: 'active',
            approved_by: appReq.auth!.userId,
            expires_at: new Date(Date.now() + row.duration_minutes * 60_000).toISOString(),
          }
        : { status: 'rejected', approved_by: appReq.auth!.userId };

    const updated = await appReq.store.update('PrivilegedAccessRequests', row.ROWID, patch);
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: `pam.${req.body.decision}`,
      resourceType: 'PrivilegedAccessRequest',
      resourceId: row.ROWID,
    });
    sendSuccess(res, updated);
  }
);

enterpriseExpansionRouter.post('/pam/requests/:id/revoke', requirePermission('pam:approve'), async (req, res) => {
  const appReq = req as AppRequest;
  const row = await appReq.store.findById<PrivilegedAccessRequest>('PrivilegedAccessRequests', String(req.params.id));
  if (!assertTenantRow(row, appReq.auth!.orgId, res, 'PrivilegedAccessRequest')) return;
  const updated = await appReq.store.update('PrivilegedAccessRequests', row.ROWID, { status: 'revoked' });
  await recordAudit(appReq.store, {
    orgId: appReq.auth!.orgId,
    actorId: appReq.auth!.userId,
    actorEmail: appReq.auth!.email,
    action: 'pam.revoked',
    resourceType: 'PrivilegedAccessRequest',
    resourceId: row.ROWID,
  });
  sendSuccess(res, updated);
});

// #20 Access Certification
enterpriseExpansionRouter.get(
  '/access-certifications',
  requirePermission('security:manage', 'access:approve', 'audit:read'),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(res, await appReq.store.list<AccessCertification>('AccessCertifications', appReq.auth!.orgId));
  }
);

enterpriseExpansionRouter.post(
  '/access-certifications',
  requirePermission('security:manage'),
  validateBody(
    z.object({
      campaign_name: z.string().trim().min(3).max(140),
      target_user_id: z.string().min(1),
      entitlement_summary: z.string().trim().min(3).max(500),
      due_date: z.string().min(8),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const targetUser = await appReq.store.findById<User>('Users', req.body.target_user_id);
    if (!assertTenantRow(targetUser, appReq.auth!.orgId, res, 'Target User')) return;
    const cert = await appReq.store.insert('AccessCertifications', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      target_user_email: targetUser.email,
      reviewer_id: appReq.auth!.userId,
      decision: 'pending',
    });
    sendSuccess(res, cert, 201);
  }
);

enterpriseExpansionRouter.post(
  '/access-certifications/:id/decide',
  requirePermission('security:manage', 'access:approve'),
  validateBody(z.object({ decision: z.enum(['certified', 'revoked']), review_notes: z.string().max(500).optional().default('') })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const cert = await appReq.store.findById<AccessCertification>('AccessCertifications', String(req.params.id));
    if (!assertTenantRow(cert, appReq.auth!.orgId, res, 'AccessCertification')) return;
    const updated = await appReq.store.update('AccessCertifications', cert.ROWID, {
      decision: req.body.decision,
      review_notes: req.body.review_notes,
      reviewer_id: appReq.auth!.userId,
      decided_at: new Date().toISOString(),
    });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: `certification.${req.body.decision}`,
      resourceType: 'AccessCertification',
      resourceId: cert.ROWID,
    });
    sendSuccess(res, updated);
  }
);

// #21 Security Incident Management
enterpriseExpansionRouter.get(
  '/security-incidents',
  requirePermission('security:manage', 'incidents:major', 'audit:read'),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(res, await appReq.store.list<SecurityIncident>('SecurityIncidents', appReq.auth!.orgId));
  }
);

enterpriseExpansionRouter.post(
  '/security-incidents',
  requirePermission('security:manage', 'incidents:major'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(200),
      tlp_level: z.enum(['white', 'green', 'amber', 'red']).default('amber'),
      threat_category: z.string().trim().min(2).max(100),
      severity: z.enum(['low', 'medium', 'high', 'critical']),
      ioc_notes: z.string().trim().max(2000).default(''),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const existing = await appReq.store.list('SecurityIncidents', appReq.auth!.orgId);
    const sec = await appReq.store.insert('SecurityIncidents', {
      org_id: appReq.auth!.orgId,
      incident_code: `SEC-${String(101 + existing.length).padStart(4, '0')}`,
      ...req.body,
      containment_status: 'investigating',
      commander_id: appReq.auth!.userId,
    });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'security_incident.created',
      resourceType: 'SecurityIncident',
      resourceId: sec.ROWID,
      details: { tlp_level: req.body.tlp_level, severity: req.body.severity },
    });
    sendSuccess(res, sec, 201);
  }
);

enterpriseExpansionRouter.patch(
  '/security-incidents/:id',
  requirePermission('security:manage'),
  validateBody(
    z.object({
      containment_status: z.enum(['investigating', 'contained', 'eradicated', 'recovered']).optional(),
      ioc_notes: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const sec = await appReq.store.findById<SecurityIncident>('SecurityIncidents', String(req.params.id));
    if (!assertTenantRow(sec, appReq.auth!.orgId, res, 'SecurityIncident')) return;
    sendSuccess(res, await appReq.store.update('SecurityIncidents', sec.ROWID, req.body));
  }
);

// #22 Vulnerability Tracking
enterpriseExpansionRouter.get(
  '/vulnerabilities',
  requirePermission('security:manage', 'servers:manage', 'network:manage', 'audit:read'),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(res, await appReq.store.list<VulnerabilityRecord>('Vulnerabilities', appReq.auth!.orgId));
  }
);

enterpriseExpansionRouter.post(
  '/vulnerabilities',
  requirePermission('security:manage', 'servers:manage', 'network:manage'),
  validateBody(
    z.object({
      cve_id: z.string().trim().min(4).max(40),
      title: z.string().trim().min(3).max(200),
      cvss_score: z.number().min(0).max(10),
      affected_ci_id: z.string().trim().min(1),
      remediation_plan: z.string().trim().max(1000).default('Apply vendor security patch'),
      remediation_due_at: z.string().min(8),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const score = Number(req.body.cvss_score);
    const severity: VulnerabilityRecord['severity'] =
      score >= 9 ? 'critical' : score >= 7 ? 'high' : score >= 4 ? 'medium' : 'low';
    const row = await appReq.store.insert('Vulnerabilities', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      severity,
      status: 'open',
    });
    sendSuccess(res, row, 201);
  }
);

enterpriseExpansionRouter.patch(
  '/vulnerabilities/:id',
  requirePermission('security:manage', 'servers:manage', 'network:manage'),
  validateBody(z.object({ status: z.enum(['open', 'in_remediation', 'patched', 'accepted_risk']) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const vuln = await appReq.store.findById<VulnerabilityRecord>('Vulnerabilities', String(req.params.id));
    if (!assertTenantRow(vuln, appReq.auth!.orgId, res, 'Vulnerability')) return;
    sendSuccess(res, await appReq.store.update('Vulnerabilities', vuln.ROWID, req.body));
  }
);

// #23 Audit Evidence Management
enterpriseExpansionRouter.get('/audit-evidence', requirePermission('audit:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<AuditEvidenceRecord>('AuditEvidence', appReq.auth!.orgId));
});

enterpriseExpansionRouter.post(
  '/audit-evidence',
  requirePermission('security:manage', 'org:manage'),
  validateBody(
    z.object({
      framework: z.enum(['SOC2', 'ISO27001', 'HIPAA', 'GDPR', 'PCI']),
      control_code: z.string().trim().min(2).max(40),
      title: z.string().trim().min(3).max(180),
      notes: z.string().trim().min(3).max(2000),
      file_name: z.string().optional(),
      content_base64: z.string().optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    let stratusKey = '';
    if (req.body.file_name && req.body.content_base64) {
      const safeName = req.body.file_name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const bucket = process.env.CATALYST_STRATUS_BUCKET || 'itdesk-attachments';
      const key = `orgs/${appReq.auth!.orgId}/evidence/${Date.now()}-${safeName}`;
      await appReq.store.putStratusObject(bucket, key, req.body.content_base64, 'application/pdf');
      stratusKey = key;
    }
    const ev = await appReq.store.insert('AuditEvidence', {
      org_id: appReq.auth!.orgId,
      framework: req.body.framework,
      control_code: req.body.control_code,
      title: req.body.title,
      notes: req.body.notes,
      stratus_key: stratusKey,
      submitted_by: appReq.auth!.userId,
      status: 'submitted',
    });
    sendSuccess(res, ev, 201);
  }
);

enterpriseExpansionRouter.patch(
  '/audit-evidence/:id/verify',
  requirePermission('audit:evidence'),
  validateBody(z.object({ status: z.enum(['verified', 'needs_revision']) })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const ev = await appReq.store.findById<AuditEvidenceRecord>('AuditEvidence', String(req.params.id));
    if (!assertTenantRow(ev, appReq.auth!.orgId, res, 'AuditEvidence')) return;
    const updated = await appReq.store.update('AuditEvidence', ev.ROWID, {
      status: req.body.status,
      verified_by: appReq.auth!.userId,
    });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: `audit.evidence_${req.body.status}`,
      resourceType: 'AuditEvidence',
      resourceId: ev.ROWID,
    });
    sendSuccess(res, updated);
  }
);

// #25 IT Budget Management
enterpriseExpansionRouter.get('/budgets', requirePermission('analytics:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<ITBudget>('ITBudgets', appReq.auth!.orgId));
});

enterpriseExpansionRouter.post(
  '/budgets',
  requirePermission('budgets:manage'),
  validateBody(
    z.object({
      fiscal_year: z.string().trim().min(4).max(12),
      category: z.enum(['hardware', 'software', 'network', 'service', 'operations']),
      department_id: z.string().optional().default(''),
      allocated_amount: z.number().min(0),
      notes: z.string().max(400).optional().default(''),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('ITBudgets', { org_id: appReq.auth!.orgId, ...req.body });
    sendSuccess(res, row, 201);
  }
);

enterpriseExpansionRouter.get('/budgets/summary', requirePermission('analytics:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const orgId = appReq.auth!.orgId;
  const [budgets, assets, licenses, prs] = await Promise.all([
    appReq.store.list<ITBudget>('ITBudgets', orgId),
    appReq.store.list<Asset>('Assets', orgId),
    appReq.store.list<SoftwareLicense>('SoftwareLicenses', orgId),
    appReq.store.list<PurchaseRequest>('PurchaseRequests', orgId),
  ]);

  const spendByCat: Record<string, number> = {
    hardware: assets.reduce((s, a) => s + Number(a.purchase_cost || 0), 0),
    software: licenses.reduce((s, l) => s + Number(l.annual_cost || 0), 0),
    network: 0,
    service: 0,
    operations: 0,
  };
  for (const pr of prs) {
    if (['approved', 'ordered', 'received'].includes(pr.status)) {
      spendByCat[pr.item_type] = (spendByCat[pr.item_type] || 0) + Number(pr.estimated_cost || 0);
    }
  }

  const summary = budgets.map((b) => {
    const actual_spend = spendByCat[b.category] || 0;
    const utilization_pct = b.allocated_amount > 0 ? Math.round((actual_spend / b.allocated_amount) * 100) : 0;
    return {
      ...b,
      actual_spend,
      remaining_amount: b.allocated_amount - actual_spend,
      utilization_pct,
    };
  });

  sendSuccess(res, summary);
});

// #27 Engineer Skill & Workload Management
enterpriseExpansionRouter.get('/workforce/profiles', requirePermission('users:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<EngineerProfile>('EngineerProfiles', appReq.auth!.orgId));
});

enterpriseExpansionRouter.post(
  '/workforce/profiles',
  requirePermission('workforce:manage'),
  validateBody(
    z.object({
      user_id: z.string().min(1),
      skills: z.array(z.string().min(1)),
      certifications: z.array(z.string()).default([]),
      max_concurrent_tickets: z.number().int().min(1).max(100).default(10),
      availability_status: z.enum(['available', 'busy', 'offline']).default('available'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const targetUser = await appReq.store.findById<User>('Users', req.body.user_id);
    if (!assertTenantRow(targetUser, appReq.auth!.orgId, res, 'User')) return;

    const existing = await appReq.store.list<EngineerProfile>('EngineerProfiles', appReq.auth!.orgId, {
      filter: { user_id: targetUser.ROWID },
    });

    const payload = {
      org_id: appReq.auth!.orgId,
      user_id: targetUser.ROWID,
      user_name: targetUser.full_name,
      skills_json: JSON.stringify(req.body.skills),
      certifications_json: JSON.stringify(req.body.certifications),
      max_concurrent_tickets: req.body.max_concurrent_tickets,
      availability_status: req.body.availability_status,
    };

    const row = existing[0]
      ? await appReq.store.update('EngineerProfiles', existing[0].ROWID, payload)
      : await appReq.store.insert('EngineerProfiles', payload);
    sendSuccess(res, row, existing[0] ? 200 : 201);
  }
);

enterpriseExpansionRouter.get('/workforce/workload', requirePermission('users:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const orgId = appReq.auth!.orgId;
  const [profiles, tickets, users] = await Promise.all([
    appReq.store.list<EngineerProfile>('EngineerProfiles', orgId),
    appReq.store.list<Ticket>('Tickets', orgId),
    appReq.store.list<User>('Users', orgId),
  ]);
  const categoryFilter = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : '';

  const workload = profiles.map((p) => {
    const user = users.find((u) => u.ROWID === p.user_id);
    const activeTickets = tickets.filter(
      (t) => t.assignee_id === p.user_id && !['resolved', 'closed'].includes(t.status)
    ).length;
    const skills = JSON.parse(p.skills_json || '[]') as string[];
    const skillMatch = categoryFilter
      ? skills.some((s) => categoryFilter.includes(s.toLowerCase()) || s.toLowerCase().includes(categoryFilter))
      : false;
    const utilizationPct = Math.round((activeTickets / Math.max(1, p.max_concurrent_tickets)) * 100);
    return {
      ...p,
      user_name: user?.full_name || p.user_name || p.user_id,
      role: user?.role || 'l1_support',
      skills,
      active_tickets: activeTickets,
      utilization_pct: utilizationPct,
      skill_match: skillMatch,
      overloaded: activeTickets >= p.max_concurrent_tickets,
    };
  });

  workload.sort((a, b) => {
    if (a.availability_status === 'available' && b.availability_status !== 'available') return -1;
    if (a.skill_match !== b.skill_match) return a.skill_match ? -1 : 1;
    return a.utilization_pct - b.utilization_pct;
  });

  sendSuccess(res, workload);
});
