import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ROLE_DEFINITIONS, ROLES } from '../../../shared/src/rbac';
import { createApp } from '../src/app';
import { InMemoryDataStore } from '../src/datastore/store';

async function setupOrg(app: ReturnType<typeof createApp>, name: string, email: string) {
  const res = await request(app).post('/api/v1/auth/register-org').send({
    organizationName: name,
    domain: `${name.toLowerCase().replace(/\s+/g, '')}.com`,
    fullName: `${name} Owner`,
    email,
    password: 'StrongPassword123!',
  });
  expect(res.status).toBe(201);
  return res.body.data as {
    token: string;
    verification_token_preview: string;
    organization: { ROWID: string };
    user: { ROWID: string };
  };
}

async function inviteAndAccept(
  app: ReturnType<typeof createApp>,
  ownerToken: string,
  email: string,
  role_key: string,
  fullName: string
) {
  const inv = await request(app)
    .post('/api/v1/users/invite')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ email, role_key });
  expect(inv.status).toBe(201);
  const acc = await request(app).post('/api/v1/auth/accept-invite').send({
    token: inv.body.data.invite_token_preview,
    fullName,
    password: 'UserPass123!',
  });
  expect(acc.status).toBe(201);
  return acc.body.data as { token: string; user: { ROWID: string } };
}

describe('ITDeskpro Enterprise API, RBAC & Multi-Tenant Security', () => {
  it('defines all 17 canonical roles with non-empty dashboards and permissions', () => {
    expect(ROLES.length).toBe(17);
    for (const r of ROLES) {
      expect(ROLE_DEFINITIONS[r].permissions.length).toBeGreaterThan(0);
      expect(ROLE_DEFINITIONS[r].navSections.length).toBeGreaterThan(0);
    }
  });

  it('enforces auth, email verification, MFA, and prevents privilege escalation', async () => {
    const store = new InMemoryDataStore();
    const app = createApp(store);

    const orgA = await setupOrg(app, 'Acme Corp', 'owner@acme.com');

    const verifyRes = await request(app).post('/api/v1/auth/verify-email').send({
      email: 'owner@acme.com',
      token: orgA.verification_token_preview,
    });
    expect(verifyRes.status).toBe(200);

    const badInvite = await request(app)
      .post('/api/v1/users/invite')
      .set('Authorization', `Bearer ${orgA.token}`)
      .send({ email: 'super@acme.com', role_key: 'platform_super_admin' });
    expect(badInvite.status).toBe(403);

    const mfaRes = await request(app)
      .post('/api/v1/auth/mfa/toggle')
      .set('Authorization', `Bearer ${orgA.token}`)
      .send({ enabled: true });
    expect(mfaRes.status).toBe(200);

    const loginNoMfa = await request(app).post('/api/v1/auth/login').send({
      email: 'owner@acme.com',
      password: 'StrongPassword123!',
    });
    expect(loginNoMfa.status).toBe(401);

    const loginWithMfa = await request(app).post('/api/v1/auth/login').send({
      email: 'owner@acme.com',
      password: 'StrongPassword123!',
      mfaCode: '123456',
    });
    expect(loginWithMfa.status).toBe(200);

    const meCustomHeader = await request(app)
      .get('/api/v1/auth/me')
      .set('X-ITDesk-Auth', loginWithMfa.body.data.token);
    expect(meCustomHeader.status).toBe(200);
    expect(meCustomHeader.body.data.user.email).toBe('owner@acme.com');

    // Google pre-flight check (registered vs unregistered)
    const googleKnown = await request(app).post('/api/v1/auth/google/check').send({ email: 'owner@acme.com' });
    expect(googleKnown.status).toBe(200);
    expect(googleKnown.body.data.registered).toBe(true);

    const googleUnknown = await request(app).post('/api/v1/auth/google/check').send({ email: 'newuser@gmail.com' });
    expect(googleUnknown.status).toBe(200);
    expect(googleUnknown.body.data.registered).toBe(false);

    // 6-digit OTP Forgot Password flow (database verification -> 6-digit OTP -> OTP verify -> password reset)
    const unknownOtp = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'nobody@acme.com' });
    expect(unknownOtp.status).toBe(404);

    const sentMail: Array<{ to: string; subject: string; content: string }> = [];
    const mailApp = createApp(store, async (opts) => {
      sentMail.push(opts);
      return true;
    });

    const otpReq = await request(mailApp).post('/api/v1/auth/forgot-password').send({ email: 'owner@acme.com' });
    expect(otpReq.status).toBe(200);
    expect(otpReq.body.data.email_verified_in_db).toBe(true);
    expect(otpReq.body.data.email_sent).toBe(true);
    expect(sentMail).toHaveLength(1);
    const otpMatch = sentMail[0].content.match(/\b(\d{6})\b/);
    expect(otpMatch).toBeTruthy();
    const otpCode = otpMatch![1];

    const badOtp = await request(mailApp)
      .post('/api/v1/auth/verify-reset-otp')
      .send({ email: 'owner@acme.com', otp: '000000' });
    expect(badOtp.status).toBe(400);

    const skipReset = await request(mailApp)
      .post('/api/v1/auth/reset-password')
      .send({ email: 'owner@acme.com', newPassword: 'NewStrongPassword123!' });
    expect(skipReset.status).toBe(400);

    const goodOtp = await request(mailApp)
      .post('/api/v1/auth/verify-reset-otp')
      .send({ email: 'owner@acme.com', otp: otpCode });
    expect(goodOtp.status).toBe(200);
    expect(goodOtp.body.data.verified).toBe(true);

    const resetDone = await request(mailApp).post('/api/v1/auth/reset-password').send({
      email: 'owner@acme.com',
      resetSessionToken: goodOtp.body.data.resetSessionToken,
      newPassword: 'NewStrongPassword123!',
    });
    expect(resetDone.status).toBe(200);
    expect(resetDone.body.data.reset).toBe(true);

    const oldPwLogin = await request(mailApp)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@acme.com', password: 'StrongPassword123!', mfaCode: '123456' });
    expect(oldPwLogin.status).toBe(401);

    const newPwLogin = await request(mailApp)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@acme.com', password: 'NewStrongPassword123!', mfaCode: '123456' });
    expect(newPwLogin.status).toBe(200);
  });

  it('enforces strict cross-tenant isolation across organizations', async () => {
    const store = new InMemoryDataStore();
    const app = createApp(store);

    const orgA = await setupOrg(app, 'Tenant Alpha', 'alpha@alpha.io');
    const orgB = await setupOrg(app, 'Tenant Beta', 'beta@beta.io');

    const tkA = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgA.token}`)
      .send({ title: 'Alpha Prod DB Latency', description: 'Production cluster slow', priority: 'critical' });
    expect(tkA.status).toBe(201);
    const ticketId = tkA.body.data.ROWID;

    const crossRead = await request(app)
      .get(`/api/v1/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${orgB.token}`);
    expect(crossRead.status).toBe(403);

    const crossList = await request(app)
      .get('/api/v1/tickets')
      .set('Authorization', `Bearer ${orgB.token}`);
    expect(crossList.status).toBe(200);
    expect(crossList.body.data).toHaveLength(0);
  });

  it('enforces server-side RBAC across employee, L1, security, system admin, and auditor roles', async () => {
    const store = new InMemoryDataStore();
    const app = createApp(store);
    const org = await setupOrg(app, 'Global Tech', 'owner@global.dev');

    const emp = await inviteAndAccept(app, org.token, 'emp@global.dev', 'employee', 'Riley Employee');
    const l1 = await inviteAndAccept(app, org.token, 'l1@global.dev', 'l1_support', 'Sam L1');
    const sec = await inviteAndAccept(app, org.token, 'sec@global.dev', 'security_admin', 'Morgan Sec');
    const sys = await inviteAndAccept(app, org.token, 'sys@global.dev', 'system_admin', 'Taylor Sys');
    const aud = await inviteAndAccept(app, org.token, 'aud@global.dev', 'auditor', 'Casey Auditor');

    const tkRes = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ title: 'VPN failing on MacBook', description: 'Timeout connecting to VPN gateway', ticket_type: 'network', priority: 'high' });
    expect(tkRes.status).toBe(201);
    const ticketId = tkRes.body.data.ROWID;

    const empPatch = await request(app)
      .patch(`/api/v1/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ status: 'resolved' });
    expect(empPatch.status).toBe(403);

    await request(app)
      .post(`/api/v1/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${l1.token}`)
      .send({ body: 'Internal: resetting radius cert', is_internal: true });

    const empDetail = await request(app)
      .get(`/api/v1/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${emp.token}`);
    expect(empDetail.body.data.comments).toHaveLength(0);

    const l1Major = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${l1.token}`)
      .send({
        ticket_id: ticketId,
        impact: 'enterprise',
        urgency: 'critical',
        is_major_incident: true,
        business_impact_summary: 'All remote staff offline',
      });
    expect(l1Major.status).toBe(403);

    const accReq = await request(app)
      .post('/api/v1/access-requests')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ application_name: 'AWS Production Console', access_level: 'ReadOnly', justification: 'On-call audit' });
    expect(accReq.status).toBe(201);

    const earlyProv = await request(app)
      .post(`/api/v1/access-requests/${accReq.body.data.ROWID}/provision`)
      .set('Authorization', `Bearer ${sys.token}`);
    expect(earlyProv.status).toBe(400);

    const approvals = await request(app)
      .get('/api/v1/approvals')
      .set('Authorization', `Bearer ${sec.token}`);
    const approvalId = approvals.body.data[0].ROWID;

    const l1Approve = await request(app)
      .post(`/api/v1/approvals/${approvalId}/decide`)
      .set('Authorization', `Bearer ${l1.token}`)
      .send({ decision: 'approved' });
    expect(l1Approve.status).toBe(403);

    const secApprove = await request(app)
      .post(`/api/v1/approvals/${approvalId}/decide`)
      .set('Authorization', `Bearer ${sec.token}`)
      .send({ decision: 'approved', reason: 'Verified manager signoff' });
    expect(secApprove.status).toBe(200);

    const sysProv = await request(app)
      .post(`/api/v1/access-requests/${accReq.body.data.ROWID}/provision`)
      .set('Authorization', `Bearer ${sys.token}`);
    expect(sysProv.status).toBe(200);
    expect(sysProv.body.data.status).toBe('provisioned');

    const audLogs = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${aud.token}`);
    expect(audLogs.status).toBe(200);
    expect(audLogs.body.data.length).toBeGreaterThan(0);

    const audMutate = await request(app)
      .patch(`/api/v1/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${aud.token}`)
      .send({ status: 'closed' });
    expect(audMutate.status).toBe(403);
  });

  it('supports Stratus attachments, CMDB impact analysis, remote consent, and honest integration checks', async () => {
    const store = new InMemoryDataStore();
    const app = createApp(store);
    const org = await setupOrg(app, 'Infra Corp', 'owner@infra.dev');
    const emp = await inviteAndAccept(app, org.token, 'user@infra.dev', 'employee', 'End User');

    const tk = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ title: 'App crash log', description: 'Need diagnostics' });
    const badMime = await request(app)
      .post(`/api/v1/tickets/${tk.body.data.ROWID}/attachments`)
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ file_name: 'run.exe', mime_type: 'application/x-msdownload', content_base64: 'AAAA' });
    expect(badMime.status).toBe(400);

    const goodUpload = await request(app)
      .post(`/api/v1/tickets/${tk.body.data.ROWID}/attachments`)
      .set('Authorization', `Bearer ${emp.token}`)
      .send({
        file_name: 'diag.txt',
        mime_type: 'text/plain',
        content_base64: Buffer.from('diagnostic log ok').toString('base64'),
      });
    expect(goodUpload.status).toBe(201);
    expect(goodUpload.body.data.attachment.stratus_key).toContain(`orgs/${org.organization.ROWID}/tickets/`);

    const rs = await request(app)
      .post('/api/v1/remote-sessions')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ ticket_id: tk.body.data.ROWID });
    expect(rs.status).toBe(201);

    const wrongConsent = await request(app)
      .post(`/api/v1/remote-sessions/${rs.body.data.ROWID}/consent`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ granted: true });
    expect(wrongConsent.status).toBe(403);

    const rightConsent = await request(app)
      .post(`/api/v1/remote-sessions/${rs.body.data.ROWID}/consent`)
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ granted: true });
    expect(rightConsent.status).toBe(200);
    expect(rightConsent.body.data.user_consent).toBe(true);

    const srv = await request(app)
      .post('/api/v1/servers')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ hostname: 'db-prod-01', environment: 'production', os_name: 'Ubuntu', ip_address: '10.0.10.5' });
    const svc = await request(app)
      .post('/api/v1/services')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ name: 'Identity SSO', category: 'Security', criticality: 'tier_1' });

    await request(app)
      .post('/api/v1/cmdb/relationships')
      .set('Authorization', `Bearer ${org.token}`)
      .send({
        source_type: 'service',
        source_id: svc.body.data.ROWID,
        source_label: 'Identity SSO',
        relationship_type: 'depends_on',
        target_type: 'server',
        target_id: srv.body.data.ROWID,
        target_label: 'db-prod-01',
        criticality: 'high',
      });

    const impact = await request(app)
      .get(`/api/v1/cmdb/impact/${srv.body.data.ROWID}`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(impact.status).toBe(200);
    expect(impact.body.data.blast_radius_score).toBe(3);
    expect(impact.body.data.downstream_nodes[0].label).toBe('Identity SSO');

    const ints = await request(app)
      .get('/api/v1/integrations')
      .set('Authorization', `Bearer ${org.token}`);
    expect(ints.status).toBe(200);
    expect(ints.body.data.every((i: { status: string }) => i.status === 'not_configured')).toBe(true);
  });

  it('supports AI RCA, Copilot, Draft KB, Multilingual, Virtual Assistant, Events, Correlation & Predictive SLAs', async () => {
    const store = new InMemoryDataStore();
    const app = createApp(store);
    const org = await setupOrg(app, 'Command Corp', 'owner@cmd.dev');
    const emp = await inviteAndAccept(app, org.token, 'emp@cmd.dev', 'employee', 'Alex Employee');
    const l2 = await inviteAndAccept(app, org.token, 'l2@cmd.dev', 'l2_support', 'Dana L2');

    // #6 Multilingual preference update
    const prefRes = await request(app)
      .patch('/api/v1/auth/preferences')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ preferred_language: 'es' });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.preferred_language).toBe('es');

    // Create two related network incidents for correlation (#10)
    const tk1 = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ title: 'VPN Gateway latency spike', description: 'Corporate VPN dropping', ticket_type: 'network', priority: 'high' });
    const tk2 = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${l2.token}`)
      .send({ title: 'VPN Timeout on remote wing', description: 'Users cannot reach VPN gateway', ticket_type: 'network', priority: 'high' });
    expect(tk1.status).toBe(201);
    expect(tk2.status).toBe(201);

    const corrRes = await request(app)
      .get('/api/v1/incidents/correlate')
      .set('Authorization', `Bearer ${l2.token}`);
    expect(corrRes.status).toBe(200);
    expect(corrRes.body.data.length).toBeGreaterThanOrEqual(1);

    // #3 AI Copilot & #5 AI KB Draft (must stay status: 'draft', requires_human_review: true)
    const copilotRes = await request(app)
      .post('/api/v1/ai/copilot')
      .set('Authorization', `Bearer ${l2.token}`)
      .send({ ticket_id: tk1.body.data.ROWID, question: 'How to isolate VPN timeout?' });
    expect(copilotRes.status).toBe(200);
    expect(copilotRes.body.data.requires_human_review).toBe(true);
    expect(copilotRes.body.data.diagnostic_steps.length).toBeGreaterThan(0);

    const kbDraftRes = await request(app)
      .post('/api/v1/ai/generate-kb')
      .set('Authorization', `Bearer ${l2.token}`)
      .send({ ticket_id: tk1.body.data.ROWID, save_draft: true });
    expect(kbDraftRes.status).toBe(201);
    expect(kbDraftRes.body.data.draft.requires_human_review).toBe(true);
    expect(kbDraftRes.body.data.saved_article.status).toBe('draft');

    // #2 AI RCA Assistant
    const prb = await request(app)
      .post('/api/v1/problems')
      .set('Authorization', `Bearer ${l2.token}`)
      .send({ title: 'Recurring VPN Radius Desync', description: 'Periodic auth timeouts', root_cause: 'Token cache saturation' });
    const rcaRes = await request(app)
      .post('/api/v1/ai/root-cause')
      .set('Authorization', `Bearer ${l2.token}`)
      .send({ problem_id: prb.body.data.ROWID });
    expect(rcaRes.status).toBe(200);
    expect(rcaRes.body.data.requires_human_review).toBe(true);
    expect(rcaRes.body.data.probable_causes.length).toBeGreaterThan(0);

    // #14 Virtual Assistant (scoped to requester's own tickets)
    const vaRes = await request(app)
      .post('/api/v1/assistant/chat')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ message: 'What is my ticket status for VPN?' });
    expect(vaRes.status).toBe(200);
    expect(vaRes.body.data.matched_tickets.some((t: { ROWID: string }) => t.ROWID === tk1.body.data.ROWID)).toBe(true);
    expect(vaRes.body.data.matched_tickets.some((t: { ROWID: string }) => t.ROWID === tk2.body.data.ROWID)).toBe(false);

    // #8 Event-to-Incident Automation & correlation
    const ev1 = await request(app)
      .post('/api/v1/events/ingest')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ source: 'Zabbix', ci_type: 'server', ci_id: 'srv-01', severity: 'critical', metric_name: 'cpu', message: 'CPU at 99% for 10m' });
    expect(ev1.status).toBe(201);
    expect(ev1.body.data.auto_created_ticket).toBeTruthy();

    const ev2 = await request(app)
      .post('/api/v1/events/ingest')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ source: 'Zabbix', ci_type: 'server', ci_id: 'srv-01', severity: 'high', metric_name: 'load', message: 'Load average spiked' });
    expect(ev2.status).toBe(201);
    expect(ev2.body.data.correlated_to).toBe(ev1.body.data.auto_created_ticket.ROWID);

    // #9 Predictive SLA warning (>75% elapsed)
    const dueSoon = new Date(Date.now() + 10 * 60_000).toISOString();
    const createdPast = new Date(Date.now() - 200 * 60_000).toISOString();
    await store.insert('Tickets', {
      org_id: org.organization.ROWID,
      ticket_number: 'INC-9999',
      title: 'About to breach ticket',
      description: 'Nearly out of SLA window',
      ticket_type: 'incident',
      category: 'Infrastructure',
      priority: 'high',
      severity: 'sev2',
      status: 'in_progress',
      requester_id: emp.user.ROWID,
      resolution_due_at: dueSoon,
      response_due_at: dueSoon,
      sla_breached: false,
      CREATEDTIME: createdPast,
    });
    const predRes = await request(app)
      .post('/api/v1/slas/predict')
      .set('Authorization', `Bearer ${org.token}`);
    expect(predRes.status).toBe(200);
    expect(predRes.body.data.at_risk_count).toBeGreaterThanOrEqual(1);
  });

  it('enforces enterprise runbooks, appointments, reservations, PAM, security, audit evidence, budgets, and scorecards', async () => {
    const store = new InMemoryDataStore();
    const app = createApp(store);
    const org = await setupOrg(app, 'Shield Corp', 'owner@shield.dev');
    const emp = await inviteAndAccept(app, org.token, 'emp@shield.dev', 'employee', 'Jordan Emp');
    const l1 = await inviteAndAccept(app, org.token, 'l1@shield.dev', 'l1_support', 'Lee L1');
    const sec = await inviteAndAccept(app, org.token, 'sec@shield.dev', 'security_admin', 'Kai Sec');
    const aud = await inviteAndAccept(app, org.token, 'aud@shield.dev', 'auditor', 'Pat Auditor');

    // #13 Automated Runbook: requires human authorization
    const rb = await request(app)
      .post('/api/v1/runbooks')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ name: 'Flush DNS Pool', category: 'Network', steps: ['Check upstream', 'Flush cache'], requires_approval: true });
    expect(rb.status).toBe(201);

    const noHumanAuth = await request(app)
      .post(`/api/v1/runbooks/${rb.body.data.ROWID}/execute`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ target_ref: 'dns-01', authorized_by_human: false });
    expect(noHumanAuth.status).toBe(400);

    const execOk = await request(app)
      .post(`/api/v1/runbooks/${rb.body.data.ROWID}/execute`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ target_ref: 'dns-01', authorized_by_human: true });
    expect(execOk.status).toBe(201);

    // #16 Support Appointment
    const appt = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ topic: 'Laptop Dock Setup', mode: 'in_person', scheduled_at: '2026-12-20T10:00', duration_minutes: 30 });
    expect(appt.status).toBe(201);

    // #17 Equipment Reservation conflict detection (409)
    const oldDate = '2022-01-01';
    const asset = await request(app)
      .post('/api/v1/assets')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ asset_tag: 'AST-501', name: 'Loaner ThinkPad', asset_type: 'laptop', purchase_cost: 1500, purchase_date: oldDate });
    expect(asset.status).toBe(201);

    const rsv1 = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ asset_id: asset.body.data.ROWID, start_date: '2026-12-21', end_date: '2026-12-25', purpose: 'Conference demo' });
    expect(rsv1.status).toBe(201);

    const rsvConflict = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${l1.token}`)
      .send({ asset_id: asset.body.data.ROWID, start_date: '2026-12-23', end_date: '2026-12-26', purpose: 'Overlap test' });
    expect(rsvConflict.status).toBe(409);

    // #19 PAM JIT & self-approval block (403)
    const pam = await request(app)
      .post('/api/v1/pam/requests')
      .set('Authorization', `Bearer ${sec.token}`)
      .send({ target_resource: 'Prod K8s Cluster', privilege_scope: 'cluster-admin', duration_minutes: 60, justification: 'Emergency hotfix' });
    expect(pam.status).toBe(201);

    const selfApprove = await request(app)
      .post(`/api/v1/pam/requests/${pam.body.data.ROWID}/decide`)
      .set('Authorization', `Bearer ${sec.token}`)
      .send({ decision: 'approved' });
    expect(selfApprove.status).toBe(403);

    const peerApprove = await request(app)
      .post(`/api/v1/pam/requests/${pam.body.data.ROWID}/decide`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ decision: 'approved' });
    expect(peerApprove.status).toBe(200);
    expect(peerApprove.body.data.status).toBe('active');

    const audPamRead = await request(app)
      .get('/api/v1/pam/requests')
      .set('Authorization', `Bearer ${aud.token}`);
    expect(audPamRead.status).toBe(200);
    expect(audPamRead.body.data.length).toBeGreaterThanOrEqual(1);

    // #20 Access Certification + Auditor read-only enforcement
    const cert = await request(app)
      .post('/api/v1/access-certifications')
      .set('Authorization', `Bearer ${sec.token}`)
      .send({ campaign_name: 'Q4 SOC2 Review', target_user_id: emp.user.ROWID, entitlement_summary: 'GitHub Enterprise', due_date: '2026-12-31' });
    expect(cert.status).toBe(201);

    const audCertMutate = await request(app)
      .post(`/api/v1/access-certifications/${cert.body.data.ROWID}/decide`)
      .set('Authorization', `Bearer ${aud.token}`)
      .send({ decision: 'certified' });
    expect(audCertMutate.status).toBe(403);

    // #21 Security Incident & #22 Vulnerability RBAC
    const empSecDenied = await request(app)
      .post('/api/v1/security-incidents')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ title: 'Unauthorized Probe', tlp_level: 'amber', threat_category: 'Recon', severity: 'high' });
    expect(empSecDenied.status).toBe(403);

    const secInc = await request(app)
      .post('/api/v1/security-incidents')
      .set('Authorization', `Bearer ${sec.token}`)
      .send({ title: 'Suspicious Token Replay', tlp_level: 'red', threat_category: 'Credential Access', severity: 'critical' });
    expect(secInc.status).toBe(201);

    const vuln = await request(app)
      .post('/api/v1/vulnerabilities')
      .set('Authorization', `Bearer ${sec.token}`)
      .send({ cve_id: 'CVE-2026-1234', title: 'OpenSSL Heap Overflow', cvss_score: 9.4, affected_ci_id: 'srv-edge-01', remediation_due_at: '2026-12-15' });
    expect(vuln.status).toBe(201);
    expect(vuln.body.data.severity).toBe('critical');

    // #23 Audit Evidence submission & Auditor verification (auditor cannot submit/fabricate evidence)
    const empUsersDenied = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${emp.token}`);
    expect(empUsersDenied.status).toBe(403);

    const audEvDenied = await request(app)
      .post('/api/v1/audit-evidence')
      .set('Authorization', `Bearer ${aud.token}`)
      .send({ framework: 'SOC2', control_code: 'CC6.2', title: 'Auditor Self Submit', notes: 'Should be blocked' });
    expect(audEvDenied.status).toBe(403);

    const ev = await request(app)
      .post('/api/v1/audit-evidence')
      .set('Authorization', `Bearer ${sec.token}`)
      .send({ framework: 'SOC2', control_code: 'CC6.2', title: 'PAM Rotation Log', notes: 'Verified zero standing privileges' });
    expect(ev.status).toBe(201);

    const verifyEv = await request(app)
      .patch(`/api/v1/audit-evidence/${ev.body.data.ROWID}/verify`)
      .set('Authorization', `Bearer ${aud.token}`)
      .send({ status: 'verified' });
    expect(verifyEv.status).toBe(200);
    expect(verifyEv.body.data.status).toBe('verified');

    // #24 License compliance & #26 Asset EOL intelligence
    await request(app)
      .post('/api/v1/licenses')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ software_name: 'DesignSuite', license_type: 'per_seat', total_seats: 10, used_seats: 12, annual_cost: 5000 });
    const licComp = await request(app)
      .get('/api/v1/licenses/compliance')
      .set('Authorization', `Bearer ${org.token}`);
    expect(licComp.status).toBe(200);
    expect(licComp.body.data[0].compliance_status).toBe('over_allocated');

    const intel = await request(app)
      .get('/api/v1/assets/intelligence')
      .set('Authorization', `Bearer ${org.token}`);
    expect(intel.status).toBe(200);
    expect(intel.body.data.eol_candidates_count).toBeGreaterThanOrEqual(1);

    // #25 IT Budget summary
    const bdg = await request(app)
      .post('/api/v1/budgets')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ fiscal_year: 'FY2026', category: 'hardware', allocated_amount: 10000 });
    expect(bdg.status).toBe(201);
    const bdgSum = await request(app)
      .get('/api/v1/budgets/summary')
      .set('Authorization', `Bearer ${org.token}`);
    expect(bdgSum.status).toBe(200);
    expect(bdgSum.body.data[0].actual_spend).toBe(1500);

    // #27 Engineer Workload & #28 Service Scorecards & #15 EXS
    const prof = await request(app)
      .post('/api/v1/workforce/profiles')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ user_id: l1.user.ROWID, skills: ['Network', 'VPN'], max_concurrent_tickets: 5, availability_status: 'available' });
    expect(prof.status).toBe(201);

    const workload = await request(app)
      .get('/api/v1/workforce/workload?category=network')
      .set('Authorization', `Bearer ${org.token}`);
    expect(workload.status).toBe(200);
    expect(workload.body.data[0].skill_match).toBe(true);

    await request(app)
      .post('/api/v1/services')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ name: 'Corp Directory', category: 'Identity', criticality: 'tier_1' });
    const scorecards = await request(app)
      .get('/api/v1/analytics/service-scorecards')
      .set('Authorization', `Bearer ${org.token}`);
    expect(scorecards.status).toBe(200);
    expect(scorecards.body.data.length).toBeGreaterThanOrEqual(1);

    const exs = await request(app)
      .get('/api/v1/analytics/experience')
      .set('Authorization', `Bearer ${org.token}`);
    expect(exs.status).toBe(200);
    expect(typeof exs.body.data.exs_score).toBe('number');
    expect(exs.body.data.kb_helpfulness_pct).toBe(100);
  });
});
