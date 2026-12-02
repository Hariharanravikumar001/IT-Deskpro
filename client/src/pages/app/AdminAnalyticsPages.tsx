import React, { useEffect, useState } from 'react';
import { hasPermission, ROLES, ROLE_DEFINITIONS, type RoleKey } from '@shared/rbac';
import type {
  AITriageSuggestion,
  AuditEvidenceRecord,
  AuditLog,
  AutomationRule,
  Department,
  IntegrationConfig,
  Location,
  Organization,
  Runbook,
  RunbookExecution,
  ServiceScorecard,
  User,
} from '@shared/types';
import { DataTable } from '../../components/ui/DataTable';
import { ErrorBanner, LoadingState, MiniBarChart, Modal, StatCard, StatusBadge } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest, getStoredToken } from '../../services/apiClient';

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<{
    total_tickets: number;
    open_tickets: number;
    major_incidents: number;
    sla_breached_count: number;
    sla_compliance_pct: number;
    total_assets: number;
    by_status: Record<string, number>;
    by_priority: Record<string, number>;
    by_category: Record<string, number>;
  } | null>(null);
  const [exp, setExp] = useState<{
    exs_score: number;
    avg_csat: number | null;
    feedback_count: number;
    sla_satisfaction_index: number;
    kb_helpfulness_pct: number;
    detractors_count: number;
  } | null>(null);
  const [scorecards, setScorecards] = useState<ServiceScorecard[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<typeof data>('/analytics/overview'),
      apiRequest<typeof exp>('/analytics/experience').catch(() => null),
      apiRequest<ServiceScorecard[]>('/analytics/service-scorecards').catch(() => []),
    ])
      .then(([ov, ex, sc]) => {
        setData(ov);
        setExp(ex);
        setScorecards(sc);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      });
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <LoadingState label="Loading IT Operations Analytics..." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>IT Operations Analytics &amp; Service Scorecards</h1><p className="muted" style={{ margin: 0 }}>Metrics, employee experience score (EXS), and service health aggregated from Catalyst Data Store records</p></div>
      </div>
      <div className="kpi-grid">
        <StatCard label="Total Tickets" value={data.total_tickets} />
        <StatCard label="Open Backlog" value={data.open_tickets} />
        <StatCard label="SLA Compliance" value={`${data.sla_compliance_pct}%`} tone={data.sla_compliance_pct >= 90 ? 'success' : 'warning'} />
        <StatCard label="Tracked Assets" value={data.total_assets} />
        {exp && (
          <>
            <StatCard label="Employee Experience Score" value={`${exp.exs_score}/100`} tone={exp.exs_score >= 80 ? 'success' : 'warning'} />
            <StatCard label="Avg CSAT" value={exp.avg_csat !== null ? `${exp.avg_csat}/5 (${exp.feedback_count})` : 'No ratings yet'} />
            <StatCard label="KB Helpfulness" value={`${exp.kb_helpfulness_pct}%`} />
          </>
        )}
      </div>
      <div className="two-col">
        <MiniBarChart title="Tickets by Status" data={data.by_status} />
        <MiniBarChart title="Tickets by Category" data={data.by_category} />
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>IT Service Performance Scorecards ({scorecards.length})</h3>
        <DataTable
          rows={scorecards}
          keyField={(r) => r.service_id}
          columns={[
            { key: 'name', label: 'Business Service', render: (r) => <strong>{r.service_name}</strong> },
            { key: 'crit', label: 'Criticality', render: (r) => r.criticality },
            { key: 'vol', label: 'Total Tickets', render: (r) => r.total_tickets },
            { key: 'open', label: 'Open Tickets', render: (r) => r.open_tickets },
            { key: 'sla', label: 'SLA Compliance', render: (r) => `${r.sla_compliance_pct}%` },
            { key: 'score', label: 'Score', render: (r) => <strong>{r.score}/100 ({r.grade})</strong> },
          ]}
        />
      </div>
    </div>
  );
};

export const AuditPage: React.FC = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [evidence, setEvidence] = useState<AuditEvidenceRecord[]>([]);
  const [openEv, setOpenEv] = useState(false);
  const [evForm, setEvForm] = useState({
    framework: 'SOC2' as AuditEvidenceRecord['framework'],
    control_code: 'CC6.1',
    title: '',
    notes: '',
  });

  async function load() {
    const [lg, ev] = await Promise.all([
      apiRequest<AuditLog[]>('/audit-logs'),
      apiRequest<AuditEvidenceRecord[]>('/audit-evidence').catch(() => []),
    ]);
    setLogs(lg);
    setEvidence(ev);
  }
  useEffect(() => {
    void load();
  }, []);

  async function downloadCsv() {
    const token = getStoredToken();
    const res = await fetch('/server/itdesk_api/api/v1/audit-logs/export', {
      headers: token ? { 'X-ITDesk-Auth': token } : {},
    });
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'itdesk-audit-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submitEvidence(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/audit-evidence', { method: 'POST', body: JSON.stringify(evForm) });
    setOpenEv(false);
    setEvForm({ framework: 'SOC2', control_code: 'CC6.1', title: '', notes: '' });
    await load();
  }

  async function verifyEvidence(id: string, status: 'verified' | 'needs_revision') {
    await apiRequest(`/audit-evidence/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await load();
  }

  const canSubmitEv = Boolean(user && (hasPermission(user.role, 'security:manage') || hasPermission(user.role, 'org:manage')));
  const canVerifyEv = Boolean(user && hasPermission(user.role, 'audit:evidence'));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Audit, Evidence &amp; Compliance Trail</h1><p className="muted" style={{ margin: 0 }}>Immutable security event log and SOC2/ISO27001/HIPAA control evidence</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          {canSubmitEv && <button type="button" className="btn btn-primary" onClick={() => setOpenEv(true)}>Upload Audit Evidence</button>}
          <button type="button" className="btn btn-secondary" onClick={() => void downloadCsv()}>Export CSV</button>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 10 }}>Compliance Control Evidence ({evidence.length})</h3>
        <DataTable
          rows={evidence}
          keyField={(r) => r.ROWID}
          columns={[
            { key: 'fw', label: 'Framework', render: (r) => <span className="badge badge-info">{r.framework}</span> },
            { key: 'ctrl', label: 'Control', render: (r) => <span className="mono">{r.control_code}</span> },
            { key: 'title', label: 'Evidence Title', render: (r) => <strong>{r.title}</strong> },
            { key: 'notes', label: 'Notes', render: (r) => r.notes },
            { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            {
              key: 'act',
              label: 'Verification',
              render: (r) =>
                canVerifyEv && r.status === 'submitted' ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void verifyEvidence(r.ROWID, 'verified')}>Verify</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void verifyEvidence(r.ROWID, 'needs_revision')}>Flag</button>
                  </div>
                ) : null,
            },
          ]}
        />
      </div>

      <DataTable
        rows={logs}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.actor_email} ${r.action} ${r.resource_type}`}
        columns={[
          { key: 'time', label: 'Timestamp', render: (r) => <span className="mono">{r.CREATEDTIME?.slice(0, 19)}</span> },
          { key: 'actor', label: 'Actor', render: (r) => r.actor_email },
          { key: 'act', label: 'Action', render: (r) => <StatusBadge value={r.action} /> },
          { key: 'res', label: 'Resource', render: (r) => `${r.resource_type} (${r.resource_id || '-'})` },
        ]}
      />

      <Modal open={openEv} title="Submit Compliance Audit Evidence" onClose={() => setOpenEv(false)}>
        <form onSubmit={submitEvidence}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="ev-fw">Framework</label>
              <select id="ev-fw" className="select" value={evForm.framework} onChange={(e) => setEvForm({ ...evForm, framework: e.target.value as AuditEvidenceRecord['framework'] })}>
                <option value="SOC2">SOC2</option>
                <option value="ISO27001">ISO27001</option>
                <option value="HIPAA">HIPAA</option>
                <option value="GDPR">GDPR</option>
                <option value="PCI">PCI</option>
              </select>
            </div>
            <div className="field"><label htmlFor="ev-ctrl">Control Code</label><input id="ev-ctrl" className="input" required value={evForm.control_code} onChange={(e) => setEvForm({ ...evForm, control_code: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="ev-t">Title</label><input id="ev-t" className="input" required value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="ev-n">Control Notes / Artifact Reference</label><textarea id="ev-n" className="textarea" required value={evForm.notes} onChange={(e) => setEvForm({ ...evForm, notes: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Submit Evidence</button>
        </form>
      </Modal>
    </div>
  );
};

export const AiSupportPage: React.FC = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [result, setResult] = useState<AITriageSuggestion | null>(null);

  async function analyze(e: React.FormEvent) {
    e.preventDefault();
    setResult(await apiRequest<AITriageSuggestion>('/ai/analyze-ticket', {
      method: 'POST',
      body: JSON.stringify({ title, description }),
    }));
  }

  return (
    <div className="two-col">
      <div className="card">
        <h1 style={{ marginTop: 0, fontSize: 20 }}>AI-Assisted Triage &amp; Guidance Workbench</h1>
        <p className="muted">Analyzes ticket text for category, priority, duplicate incidents, and KB matches. Authorized human review is required before applying changes.</p>
        <form onSubmit={analyze}>
          <div className="field"><label htmlFor="ai-t">Issue Summary</label><input id="ai-t" className="input" required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="field"><label htmlFor="ai-d">Issue Description</label><textarea id="ai-d" className="textarea" rows={4} required value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <button type="submit" className="btn btn-primary">Generate AI Suggestion</button>
        </form>
      </div>
      <div className="card">
        <h3 className="card-title">AI Analysis Output</h3>
        {!result ? (
          <div className="muted">Submit an issue summary to inspect recommendations.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div><strong>Suggested Category:</strong> {result.suggested_category}</div>
            <div><strong>Suggested Priority:</strong> <StatusBadge value={result.suggested_priority} /> (Confidence {Math.round(result.confidence * 100)}%)</div>
            <div><strong>Human Review Required:</strong> {result.requires_human_review ? 'Yes (Enforced)' : 'No'}</div>
            <div><strong>Draft Guidance:</strong><pre style={{ whiteSpace: 'pre-wrap', background: 'var(--bg-subtle)', padding: 10, borderRadius: 6 }}>{result.draft_guidance}</pre></div>
          </div>
        )}
      </div>
    </div>
  );
};

export const AutomationPage: React.FC = () => {
  const { user } = useAuth();
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [runbooks, setRunbooks] = useState<Runbook[]>([]);
  const [executions, setExecutions] = useState<RunbookExecution[]>([]);
  const [open, setOpen] = useState(false);
  const [openRb, setOpenRb] = useState(false);
  const [execModal, setExecModal] = useState<Runbook | null>(null);
  const [execTarget, setExecTarget] = useState('srv-core-01');
  const [humanAuthorized, setHumanAuthorized] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState<AutomationRule['trigger_event']>('ticket_created');
  const [matchCategory, setMatchCategory] = useState('');
  const [setPriority, setSetPriority] = useState('high');

  const [rbForm, setRbForm] = useState({ name: '', category: 'Infrastructure', description: '', stepsText: 'Drain active traffic\nRestart target worker service\nVerify health probe', requires_approval: true });

  async function load() {
    const [rl, rb, ex] = await Promise.all([
      apiRequest<AutomationRule[]>('/automations'),
      apiRequest<Runbook[]>('/runbooks').catch(() => []),
      apiRequest<RunbookExecution[]>('/runbooks/executions').catch(() => []),
    ]);
    setRules(rl);
    setRunbooks(rb);
    setExecutions(ex);
  }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/automations', {
      method: 'POST',
      body: JSON.stringify({
        name,
        trigger_event: trigger,
        conditions_json: JSON.stringify(matchCategory ? { category: matchCategory } : {}),
        actions_json: JSON.stringify({ set_priority: setPriority }),
      }),
    });
    setOpen(false);
    await load();
  }

  async function createRunbook(e: React.FormEvent) {
    e.preventDefault();
    const steps = rbForm.stepsText.split('\n').map((s) => s.trim()).filter(Boolean);
    await apiRequest('/runbooks', {
      method: 'POST',
      body: JSON.stringify({
        name: rbForm.name,
        category: rbForm.category,
        description: rbForm.description,
        steps,
        requires_approval: rbForm.requires_approval,
      }),
    });
    setOpenRb(false);
    setRbForm({ name: '', category: 'Infrastructure', description: '', stepsText: 'Verify target health\nExecute remediation\nConfirm telemetry recovery', requires_approval: true });
    await load();
  }

  async function executeRunbook(e: React.FormEvent) {
    e.preventDefault();
    if (!execModal || !humanAuthorized) return;
    await apiRequest(`/runbooks/${execModal.ROWID}/execute`, {
      method: 'POST',
      body: JSON.stringify({ target_ref: execTarget, authorized_by_human: humanAuthorized }),
    });
    setNotice(`Runbook "${execModal.name}" executed on target "${execTarget}" and recorded in AuditLogs.`);
    setExecModal(null);
    setHumanAuthorized(false);
    await load();
  }

  const canExecRb = Boolean(user && hasPermission(user.role, 'runbooks:execute'));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Workflow Automation &amp; Automated Runbooks</h1><p className="muted" style={{ margin: 0 }}>Event-driven IT rules and human-authorized operational runbooks</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => setOpenRb(true)}>New Runbook</button>
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Create Automation Rule</button>
        </div>
      </div>

      {notice && <div className="badge badge-success" style={{ padding: 10 }}>{notice}</div>}

      <DataTable
        rows={rules}
        keyField={(r) => r.ROWID}
        columns={[
          { key: 'n', label: 'Rule Name', render: (r) => <strong>{r.name}</strong> },
          { key: 'tr', label: 'Trigger', render: (r) => <span className="mono">{r.trigger_event}</span> },
          { key: 'ex', label: 'Executions', render: (r) => r.execution_count },
          { key: 'st', label: 'Status', render: (r) => (r.is_active ? <StatusBadge value="active" /> : <StatusBadge value="deactivated" />) },
        ]}
      />

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 10 }}>Automated Runbooks ({runbooks.length})</h3>
        <DataTable
          rows={runbooks}
          keyField={(r) => r.ROWID}
          columns={[
            { key: 'name', label: 'Runbook', render: (r) => <strong>{r.name}</strong> },
            { key: 'cat', label: 'Category', render: (r) => r.category },
            { key: 'auth', label: 'Approval Gate', render: (r) => (r.requires_approval ? 'Approver / Security Required' : 'Standard Human Auth') },
            { key: 'cnt', label: 'Runs', render: (r) => r.execution_count },
            {
              key: 'act',
              label: 'Execute',
              render: (r) =>
                canExecRb ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setExecModal(r); setHumanAuthorized(false); }}>
                    Runbook Execute
                  </button>
                ) : null,
            },
          ]}
        />
      </div>

      {executions.length > 0 && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Recent Runbook Executions ({executions.length})</h3>
          {executions.slice(0, 6).map((ex) => (
            <div key={ex.ROWID} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span><strong>{ex.runbook_name}</strong> on <span className="mono">{ex.target_ref}</span> — {ex.output_summary}</span>
              <StatusBadge value={ex.status} />
            </div>
          ))}
        </div>
      )}

      <Modal open={open} title="Create Workflow Automation Rule" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="au-n">Rule Name</label><input id="au-n" className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label htmlFor="au-tr">Trigger Event</label><select id="au-tr" className="select" value={trigger} onChange={(e) => setTrigger(e.target.value as AutomationRule['trigger_event'])}><option value="ticket_created">Ticket Created</option><option value="ticket_updated">Ticket Updated</option><option value="sla_breach">SLA Breach</option></select></div>
          <div className="field"><label htmlFor="au-cat">Match Category (optional)</label><input id="au-cat" className="input" value={matchCategory} onChange={(e) => setMatchCategory(e.target.value)} placeholder="Network & Connectivity" /></div>
          <div className="field"><label htmlFor="au-pr">Action: Set Priority</label><select id="au-pr" className="select" value={setPriority} onChange={(e) => setSetPriority(e.target.value)}><option value="high">High</option><option value="critical">Critical</option></select></div>
          <button type="submit" className="btn btn-primary">Save Rule</button>
        </form>
      </Modal>

      <Modal open={openRb} title="Create Automated Runbook" onClose={() => setOpenRb(false)}>
        <form onSubmit={createRunbook}>
          <div className="form-grid">
            <div className="field"><label htmlFor="rb-n">Runbook Name</label><input id="rb-n" className="input" required value={rbForm.name} onChange={(e) => setRbForm({ ...rbForm, name: e.target.value })} /></div>
            <div className="field"><label htmlFor="rb-c">Category</label><input id="rb-c" className="input" required value={rbForm.category} onChange={(e) => setRbForm({ ...rbForm, category: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="rb-d">Description</label><input id="rb-d" className="input" value={rbForm.description} onChange={(e) => setRbForm({ ...rbForm, description: e.target.value })} /></div>
          <div className="field"><label htmlFor="rb-s">Steps (one per line)</label><textarea id="rb-s" className="textarea" rows={3} required value={rbForm.stepsText} onChange={(e) => setRbForm({ ...rbForm, stepsText: e.target.value })} /></div>
          <div className="field">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={rbForm.requires_approval} onChange={(e) => setRbForm({ ...rbForm, requires_approval: e.target.checked })} />
              Requires Approver / Security Role Authorization
            </label>
          </div>
          <button type="submit" className="btn btn-primary">Save Runbook</button>
        </form>
      </Modal>

      <Modal open={Boolean(execModal)} title={execModal ? `Authorize & Execute: ${execModal.name}` : ''} onClose={() => setExecModal(null)}>
        {execModal && (
          <form onSubmit={executeRunbook}>
            <div className="field">
              <label htmlFor="rb-tgt">Target CI / Node Reference</label>
              <input id="rb-tgt" className="input" required value={execTarget} onChange={(e) => setExecTarget(e.target.value)} />
            </div>
            <div className="field">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={humanAuthorized} onChange={(e) => setHumanAuthorized(e.target.checked)} />
                I explicitly authorize executing this runbook on the target CI (logged to AuditLogs).
              </label>
            </div>
            <button type="submit" className="btn btn-primary" disabled={!humanAuthorized}>Confirm &amp; Execute Runbook</button>
          </form>
        )}
      </Modal>
    </div>
  );
};

export const UsersRolesPage: React.FC = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [openInvite, setOpenInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<RoleKey>('l1_support');
  const [invitePreview, setInvitePreview] = useState<string | null>(null);
  const canManageUsers = Boolean(user && hasPermission(user.role, 'users:manage'));

  async function load() { setUsers(await apiRequest<User[]>('/users').catch(() => [])); }
  useEffect(() => { void load(); }, []);

  async function inviteUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest<{ invite_token_preview?: string }>('/users/invite', {
      method: 'POST',
      body: JSON.stringify({ email: inviteEmail, role_key: inviteRole }),
    });
    setInvitePreview(res.invite_token_preview || 'Invitation issued.');
    setInviteEmail('');
    setOpenInvite(false);
    await load();
  }

  async function changeRole(userId: string, role: RoleKey) {
    await apiRequest(`/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) });
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Users, Invitations &amp; 17-Role RBAC</h1><p className="muted" style={{ margin: 0 }}>Manage organization users, invitations, and role assignments</p></div>
        {canManageUsers && <button type="button" className="btn btn-primary" onClick={() => setOpenInvite(true)}>Invite User</button>}
      </div>
      {invitePreview && <div className="badge badge-info" style={{ padding: 10, marginBottom: 12 }}>Invite token (dev preview): <span className="mono">{invitePreview}</span></div>}
      <DataTable
        rows={users}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.full_name} ${r.email} ${r.role}`}
        columns={[
          { key: 'name', label: 'User', render: (r) => <strong>{r.full_name}</strong> },
          { key: 'email', label: 'Email', render: (r) => r.email },
          {
            key: 'role',
            label: 'Role',
            render: (r) =>
              canManageUsers ? (
                <select className="select" value={r.role} onChange={(e) => void changeRole(r.ROWID, e.target.value as RoleKey)}>
                  {ROLES.filter((rk) => rk !== 'platform_super_admin').map((rk) => (
                    <option key={rk} value={rk}>{ROLE_DEFINITIONS[rk].displayName}</option>
                  ))}
                </select>
              ) : (
                <span>{ROLE_DEFINITIONS[r.role]?.displayName || r.role}</span>
              ),
          },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      <Modal open={openInvite} title="Invite Organization Member" onClose={() => setOpenInvite(false)}>
        <form onSubmit={inviteUser}>
          <div className="field"><label htmlFor="iv-e">Work Email</label><input id="iv-e" type="email" className="input" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} /></div>
          <div className="field">
            <label htmlFor="iv-r">Assigned Role</label>
            <select id="iv-r" className="select" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as RoleKey)}>
              {ROLES.filter((rk) => rk !== 'platform_super_admin').map((rk) => (
                <option key={rk} value={rk}>{ROLE_DEFINITIONS[rk].displayName}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary">Send Invitation</button>
        </form>
      </Modal>
    </div>
  );
};

export const OrganizationPage: React.FC = () => {
  const { organization } = useAuth();
  const [depts, setDepts] = useState<Department[]>([]);
  const [locs, setLocs] = useState<Location[]>([]);
  const [deptName, setDeptName] = useState('');
  const [locName, setLocName] = useState('');

  async function load() {
    const [d, l] = await Promise.all([apiRequest<Department[]>('/org/departments'), apiRequest<Location[]>('/org/locations')]);
    setDepts(d);
    setLocs(l);
  }
  useEffect(() => { void load(); }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <h1 style={{ marginTop: 0, fontSize: 22 }}>{organization?.name}</h1>
        <p className="muted" style={{ marginBottom: 0 }}>Slug: <span className="mono">{organization?.slug}</span> • Plan: <StatusBadge value={organization?.plan_tier || 'free_starter'} /></p>
      </div>
      <div className="two-col">
        <div className="card">
          <h3 className="card-title">Departments ({depts.length})</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/org/departments', { method: 'POST', body: JSON.stringify({ name: deptName }) });
              setDeptName('');
              await load();
            }}
            style={{ display: 'flex', gap: 8, margin: '10px 0' }}
          >
            <input className="input" required placeholder="New department..." value={deptName} onChange={(e) => setDeptName(e.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm">Add</button>
          </form>
          {depts.map((d) => <div key={d.ROWID} style={{ padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>{d.name}</div>)}
        </div>
        <div className="card">
          <h3 className="card-title">Locations ({locs.length})</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/org/locations', { method: 'POST', body: JSON.stringify({ name: locName }) });
              setLocName('');
              await load();
            }}
            style={{ display: 'flex', gap: 8, margin: '10px 0' }}
          >
            <input className="input" required placeholder="New office location..." value={locName} onChange={(e) => setLocName(e.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm">Add</button>
          </form>
          {locs.map((l) => <div key={l.ROWID} style={{ padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>{l.name}</div>)}
        </div>
      </div>
    </div>
  );
};

export const PlatformTenantsPage: React.FC = () => {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  useEffect(() => {
    apiRequest<Organization[]>('/platform/orgs').then(setOrgs);
  }, []);

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: 22 }}>Platform Tenants (Super Admin)</h1>
      <DataTable
        rows={orgs}
        keyField={(r) => r.ROWID}
        columns={[
          { key: 'name', label: 'Organization', render: (r) => <strong>{r.name}</strong> },
          { key: 'slug', label: 'Slug', render: (r) => <span className="mono">{r.slug}</span> },
          { key: 'plan', label: 'Plan', render: (r) => <StatusBadge value={r.plan_tier} /> },
          { key: 'sub', label: 'Status', render: (r) => <StatusBadge value={r.subscription_status} /> },
        ]}
      />
    </div>
  );
};

export const IntegrationsPage: React.FC = () => {
  const [items, setItems] = useState<Array<IntegrationConfig & { message: string; capabilities: string[] }>>([]);

  async function load() { setItems(await apiRequest('/integrations')); }
  useEffect(() => { void load(); }, []);

  async function toggle(provider: string, is_enabled: boolean) {
    await apiRequest(`/integrations/${provider}`, { method: 'PATCH', body: JSON.stringify({ is_enabled }) });
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Zoho Ecosystem Integrations</h1><p className="muted" style={{ margin: 0 }}>Real server-side adapter health checks (never mocked)</p></div>
      </div>
      <div className="kpi-grid">
        {items.map((item) => (
          <div key={item.provider} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong className="mono">{item.provider}</strong>
                <StatusBadge value={item.status} />
              </div>
              <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>{item.message}</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void toggle(item.provider, !item.is_enabled)}
            >
              {item.is_enabled ? 'Disable Adapter' : 'Enable Adapter'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SystemAdminPage: React.FC = () => {
  const { user, refreshSession } = useAuth();
  const [msg, setMsg] = useState<string | null>(null);

  async function toggleMfa() {
    if (!user) return;
    await apiRequest('/auth/mfa/toggle', { method: 'POST', body: JSON.stringify({ enabled: !user.mfa_enabled }) });
    await refreshSession();
    setMsg(`MFA ${!user.mfa_enabled ? 'enabled' : 'disabled'} on your account.`);
  }

  return (
    <div className="card">
      <h1 style={{ marginTop: 0, fontSize: 22 }}>System Administration &amp; Security Controls</h1>
      {msg && <div className="badge badge-success" style={{ padding: 8, marginBottom: 12 }}>{msg}</div>}
      <p className="muted">Configure account MFA, inspect Catalyst runtime status, and review tenant security posture.</p>
      <button type="button" className="btn btn-primary" onClick={() => void toggleMfa()}>
        {user?.mfa_enabled ? 'Disable Account MFA' : 'Enable Account MFA'}
      </button>
    </div>
  );
};
