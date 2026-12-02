import React, { useEffect, useState } from 'react';
import { hasPermission } from '@shared/rbac';
import type {
  AccessRequest,
  ApprovalRecord,
  ChangeRequest,
  Contract,
  ITService,
  KnowledgeArticle,
  LifecycleWorkflow,
  MaintenanceSchedule,
  PurchaseRequest,
  RemoteSession,
  Ticket,
  Vendor,
} from '@shared/types';
import { DataTable } from '../../components/ui/DataTable';
import { Modal, StatusBadge } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';

export const AccessLifecyclePage: React.FC = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [workflows, setWorkflows] = useState<LifecycleWorkflow[]>([]);
  const [openReq, setOpenReq] = useState(false);
  const [openWf, setOpenWf] = useState(false);
  const [reqForm, setReqForm] = useState({ application_name: '', access_level: 'Standard User', justification: '' });
  const [wfForm, setWfForm] = useState({ workflow_type: 'onboarding' as LifecycleWorkflow['workflow_type'], employee_name: '', employee_email: '', target_date: '2026-12-15' });

  async function load() {
    const [r, w] = await Promise.all([
      apiRequest<AccessRequest[]>('/access-requests'),
      apiRequest<LifecycleWorkflow[]>('/lifecycle-workflows').catch(() => []),
    ]);
    setRequests(r);
    setWorkflows(w);
  }
  useEffect(() => { void load(); }, []);

  async function createAccess(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/access-requests', { method: 'POST', body: JSON.stringify(reqForm) });
    setOpenReq(false);
    await load();
  }

  async function createWorkflow(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/lifecycle-workflows', { method: 'POST', body: JSON.stringify(wfForm) });
    setOpenWf(false);
    await load();
  }

  async function provision(id: string) {
    await apiRequest(`/access-requests/${id}/provision`, { method: 'POST' });
    await load();
  }

  async function toggleChecklistStep(wf: LifecycleWorkflow, stepIdx: number) {
    let steps: Array<{ step: string; done: boolean }> = [];
    try {
      steps = JSON.parse(wf.checklist_json || '[]') as Array<{ step: string; done: boolean }>;
    } catch {
      steps = [];
    }
    const updated = steps.map((s, idx) => (idx === stepIdx ? { ...s, done: !s.done } : s));
    const allDone = updated.length > 0 && updated.every((s) => s.done);
    await apiRequest(`/lifecycle-workflows/${wf.ROWID}`, {
      method: 'PATCH',
      body: JSON.stringify({
        checklist_json: JSON.stringify(updated),
        status: allDone ? 'completed' : 'in_progress',
      }),
    });
    await load();
  }

  const canProvision = Boolean(user && hasPermission(user.role, 'access:provision'));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Access Governance &amp; Automated Onboarding/Offboarding</h1><p className="muted" style={{ margin: 0 }}>Application permission requests, provisioning, and HR-to-IT lifecycle checklists</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          {user && hasPermission(user.role, 'org:manage') && (
            <button type="button" className="btn btn-secondary" onClick={() => setOpenWf(true)}>New Onboarding / Offboarding</button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setOpenReq(true)}>Request Access</button>
        </div>
      </div>

      <DataTable
        rows={requests}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.application_name} ${r.access_level} ${r.status}`}
        columns={[
          { key: 'app', label: 'Application', render: (r) => <strong>{r.application_name}</strong> },
          { key: 'lvl', label: 'Access Level', render: (r) => r.access_level },
          { key: 'just', label: 'Justification', render: (r) => r.justification },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'act',
            label: 'Provision',
            render: (r) =>
              r.status === 'approved' && user && hasPermission(user.role, 'access:provision') ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void provision(r.ROWID)}>Provision</button>
              ) : null,
          },
        ]}
      />

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 10 }}>Automated Employee Onboarding / Offboarding Workflows ({workflows.length})</h3>
        {workflows.map((w) => {
          let steps: Array<{ step: string; done: boolean }> = [];
          try {
            steps = JSON.parse(w.checklist_json || '[]') as Array<{ step: string; done: boolean }>;
          } catch {
            steps = [];
          }
          return (
            <div key={w.ROWID} style={{ padding: '10px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span><strong>{w.employee_name}</strong> ({w.employee_email}) • {w.workflow_type} • Target: {w.target_date}</span>
                <StatusBadge value={w.status} />
              </div>
              {steps.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {steps.map((s, idx) => (
                    <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                      <input
                        type="checkbox"
                        checked={s.done}
                        disabled={!canProvision}
                        onChange={() => void toggleChecklistStep(w, idx)}
                      />
                      <span style={{ textDecoration: s.done ? 'line-through' : 'none' }}>{s.step}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={openReq} title="Request Application Access" onClose={() => setOpenReq(false)}>
        <form onSubmit={createAccess}>
          <div className="field"><label htmlFor="ac-app">Application</label><input id="ac-app" className="input" required value={reqForm.application_name} onChange={(e) => setReqForm({ ...reqForm, application_name: e.target.value })} /></div>
          <div className="field"><label htmlFor="ac-lvl">Access Level</label><input id="ac-lvl" className="input" required value={reqForm.access_level} onChange={(e) => setReqForm({ ...reqForm, access_level: e.target.value })} /></div>
          <div className="field"><label htmlFor="ac-j">Justification</label><textarea id="ac-j" className="textarea" required value={reqForm.justification} onChange={(e) => setReqForm({ ...reqForm, justification: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Submit for Approval</button>
        </form>
      </Modal>

      <Modal open={openWf} title="Launch Onboarding / Offboarding Workflow" onClose={() => setOpenWf(false)}>
        <form onSubmit={createWorkflow}>
          <div className="field"><label htmlFor="wf-t">Workflow Type</label><select id="wf-t" className="select" value={wfForm.workflow_type} onChange={(e) => setWfForm({ ...wfForm, workflow_type: e.target.value as LifecycleWorkflow['workflow_type'] })}><option value="onboarding">Employee Onboarding</option><option value="offboarding">Employee Offboarding</option></select></div>
          <div className="field"><label htmlFor="wf-n">Employee Name</label><input id="wf-n" className="input" required value={wfForm.employee_name} onChange={(e) => setWfForm({ ...wfForm, employee_name: e.target.value })} /></div>
          <div className="field"><label htmlFor="wf-e">Employee Email</label><input id="wf-e" type="email" className="input" required value={wfForm.employee_email} onChange={(e) => setWfForm({ ...wfForm, employee_email: e.target.value })} /></div>
          <div className="field"><label htmlFor="wf-d">Target Date</label><input id="wf-d" type="date" className="input" required value={wfForm.target_date} onChange={(e) => setWfForm({ ...wfForm, target_date: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Launch Workflow</button>
        </form>
      </Modal>
    </div>
  );
};

export const ServiceCatalogPage: React.FC = () => {
  const [services, setServices] = useState<ITService[]>([]);
  const [requested, setRequested] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ITService[]>('/services').then((s) => setServices(s.filter((x) => x.catalog_enabled)));
  }, []);

  async function requestService(svc: ITService) {
    await apiRequest('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        title: `Service Request: ${svc.name}`,
        description: `Requested via IT Service Catalog (${svc.category}).`,
        ticket_type: 'service_request',
        category: svc.category,
        priority: svc.criticality === 'tier_1' ? 'high' : 'medium',
        service_id: svc.ROWID,
      }),
    });
    setRequested(`Submitted service request for "${svc.name}".`);
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>IT Service Catalog</h1><p className="muted" style={{ margin: 0 }}>Standardized IT request templates with automated SLA routing</p></div>
      </div>
      {requested && <div className="badge badge-success" style={{ padding: 10, marginBottom: 14 }}>{requested}</div>}
      <div className="kpi-grid">
        {services.map((svc) => (
          <div key={svc.ROWID} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="muted" style={{ fontSize: 12 }}>{svc.category}</div>
              <h3 style={{ margin: '4px 0 6px' }}>{svc.name}</h3>
              <p className="muted" style={{ margin: 0 }}>{svc.description}</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <StatusBadge value={svc.status} />
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void requestService(svc)}>Request Service</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ApprovalsPage: React.FC = () => {
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  async function load() { setApprovals(await apiRequest<ApprovalRecord[]>('/approvals')); }
  useEffect(() => { void load(); }, []);

  async function decide(id: string, decision: 'approved' | 'rejected') {
    await apiRequest(`/approvals/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason: decision === 'approved' ? 'Approved via ITDesk Pro' : 'Rejected via ITDesk Pro' }),
    });
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Multi-Level Approvals</h1><p className="muted" style={{ margin: 0 }}>Change, access, and procurement approval queue</p></div>
      </div>
      <DataTable
        rows={approvals}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.entity_title} ${r.entity_type} ${r.decision}`}
        columns={[
          { key: 'type', label: 'Type', render: (r) => r.entity_type },
          { key: 'title', label: 'Item', render: (r) => <strong>{r.entity_title}</strong> },
          { key: 'role', label: 'Required Role', render: (r) => <span className="mono">{r.approver_role}</span> },
          { key: 'dec', label: 'Decision', render: (r) => <StatusBadge value={r.decision} /> },
          {
            key: 'act',
            label: 'Actions',
            render: (r) =>
              r.decision === 'pending' ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void decide(r.ROWID, 'approved')}>Approve</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => void decide(r.ROWID, 'rejected')}>Reject</button>
                </div>
              ) : null,
          },
        ]}
      />
    </div>
  );
};

export const ChangesPage: React.FC = () => {
  const [changes, setChanges] = useState<ChangeRequest[]>([]);
  const [services, setServices] = useState<ITService[]>([]);
  const [open, setOpen] = useState(false);
  const [impactModal, setImpactModal] = useState<{
    change_id: string;
    total_blast_radius_score: number;
    analyses: Array<{
      root_node_id: string;
      blast_radius_score: number;
      direct_dependents?: unknown[];
      downstream_nodes: Array<{ id: string; label: string; type: string; depth: number; criticality: string }>;
    }>;
  } | null>(null);
  const [form, setForm] = useState({
    title: '',
    change_type: 'normal' as ChangeRequest['change_type'],
    risk_level: 'medium' as ChangeRequest['risk_level'],
    impact_analysis: '',
    implementation_plan: '',
    rollback_plan: '',
    affected_service_ids: [] as string[],
  });

  async function load() {
    const [chg, svc] = await Promise.all([
      apiRequest<ChangeRequest[]>('/changes'),
      apiRequest<ITService[]>('/services').catch(() => []),
    ]);
    setChanges(chg);
    setServices(svc);
  }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/changes', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    setForm({
      title: '',
      change_type: 'normal',
      risk_level: 'medium',
      impact_analysis: '',
      implementation_plan: '',
      rollback_plan: '',
      affected_service_ids: [],
    });
    await load();
  }

  async function viewImpact(changeId: string) {
    const res = await apiRequest<NonNullable<typeof impactModal>>(`/changes/${changeId}/impact`);
    setImpactModal(res);
  }

  function toggleAffectedService(serviceId: string) {
    setForm((prev) => ({
      ...prev,
      affected_service_ids: prev.affected_service_ids.includes(serviceId)
        ? prev.affected_service_ids.filter((id) => id !== serviceId)
        : [...prev.affected_service_ids, serviceId],
    }));
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Change Management (CAB)</h1><p className="muted" style={{ margin: 0 }}>Risk assessment, CMDB blast radius analysis, rollback plans, and post-implementation review</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>New Change Request</button>
      </div>
      <DataTable
        rows={changes}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.change_number} ${r.title} ${r.status}`}
        columns={[
          { key: 'num', label: 'Change #', render: (r) => <span className="mono">{r.change_number}</span> },
          { key: 'title', label: 'Title', render: (r) => <strong>{r.title}</strong> },
          { key: 'type', label: 'Type', render: (r) => r.change_type },
          { key: 'risk', label: 'Risk', render: (r) => <StatusBadge value={r.risk_level} /> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'impact',
            label: 'Blast Radius',
            render: (r) => (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void viewImpact(r.ROWID)}>
                Analyze Impact
              </button>
            ),
          },
        ]}
      />
      <Modal open={open} title="Submit Change Request" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="ch-t">Title</label><input id="ch-t" className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="ch-type">Change Type</label><select id="ch-type" className="select" value={form.change_type} onChange={(e) => setForm({ ...form, change_type: e.target.value as ChangeRequest['change_type'] })}><option value="standard">Standard (Pre-Approved)</option><option value="normal">Normal (CAB Approval)</option><option value="emergency">Emergency</option></select></div>
            <div className="field"><label htmlFor="ch-risk">Risk Level</label><select id="ch-risk" className="select" value={form.risk_level} onChange={(e) => setForm({ ...form, risk_level: e.target.value as ChangeRequest['risk_level'] })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div>
          </div>
          {services.length > 0 && (
            <div className="field">
              <label>Affected Business Services (CMDB Blast Radius)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {services.map((s) => (
                  <label key={s.ROWID} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={form.affected_service_ids.includes(s.ROWID)}
                      onChange={() => toggleAffectedService(s.ROWID)}
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="field"><label htmlFor="ch-imp">Impact Analysis</label><textarea id="ch-imp" className="textarea" required value={form.impact_analysis} onChange={(e) => setForm({ ...form, impact_analysis: e.target.value })} /></div>
          <div className="field"><label htmlFor="ch-plan">Implementation Plan</label><textarea id="ch-plan" className="textarea" required value={form.implementation_plan} onChange={(e) => setForm({ ...form, implementation_plan: e.target.value })} /></div>
          <div className="field"><label htmlFor="ch-rb">Rollback Plan</label><textarea id="ch-rb" className="textarea" required value={form.rollback_plan} onChange={(e) => setForm({ ...form, rollback_plan: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Submit Change</button>
        </form>
      </Modal>

      <Modal open={Boolean(impactModal)} title="Change Impact &amp; CMDB Blast Radius" onClose={() => setImpactModal(null)}>
        {impactModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div><strong>Total Blast Radius Score:</strong> {impactModal.total_blast_radius_score}</div>
            {impactModal.analyses.length === 0 ? (
              <div className="muted">No affected business services linked to this change request.</div>
            ) : (
              impactModal.analyses.map((a) => {
                const nodes = a.downstream_nodes || [];
                return (
                  <div key={a.root_node_id} className="card" style={{ padding: 10 }}>
                    <div><strong>Root Service ID:</strong> <span className="mono">{a.root_node_id}</span> • Score: {a.blast_radius_score}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      Downstream CIs ({nodes.length}):{' '}
                      {nodes.length === 0
                        ? 'None mapped in CMDB'
                        : nodes.map((n) => `${n.type}:${n.label || n.id} (depth ${n.depth})`).join(', ')}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export const KnowledgeBasePage: React.FC = () => {
  const { user } = useAuth();
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'troubleshooting' as KnowledgeArticle['category'], content_md: '', status: 'published' as KnowledgeArticle['status'] });

  async function load() { setArticles(await apiRequest<KnowledgeArticle[]>('/kb')); }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/kb', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    setForm({ title: '', category: 'troubleshooting', content_md: '', status: 'published' });
    await load();
  }

  async function vote(id: string, helpful: boolean) {
    await apiRequest(`/kb/${id}/feedback`, { method: 'POST', body: JSON.stringify({ helpful }) });
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Knowledge Base &amp; SOPs</h1><p className="muted" style={{ margin: 0 }}>Troubleshooting guides, FAQs, SOPs, versioning, and employee feedback</p></div>
        {user && hasPermission(user.role, 'kb:manage') && (
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Author Article</button>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {articles.map((a) => (
          <div key={a.ROWID} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div>
                <strong>{a.title}</strong>
                <div className="muted">{a.category} • Version {a.version}</div>
              </div>
              <StatusBadge value={a.status} />
            </div>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{a.content_md}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void vote(a.ROWID, true)}>Helpful ({a.helpful_count})</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void vote(a.ROWID, false)}>Needs Improvement ({a.not_helpful_count})</button>
            </div>
          </div>
        ))}
      </div>
      <Modal open={open} title="Publish Knowledge Article" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="kb-t">Title</label><input id="kb-t" className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="kb-c">Category</label><select id="kb-c" className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as KnowledgeArticle['category'] })}><option value="troubleshooting">Troubleshooting</option><option value="faq">FAQ</option><option value="sop">SOP</option><option value="policy">Policy</option></select></div>
            <div className="field"><label htmlFor="kb-s">Status</label><select id="kb-s" className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as KnowledgeArticle['status'] })}><option value="draft">Draft</option><option value="in_review">In Review</option><option value="published">Published</option></select></div>
          </div>
          <div className="field"><label htmlFor="kb-m">Content (Markdown)</label><textarea id="kb-m" className="textarea" rows={5} required value={form.content_md} onChange={(e) => setForm({ ...form, content_md: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Save Article</button>
        </form>
      </Modal>
    </div>
  );
};

export const RemoteSupportPage: React.FC = () => {
  const [sessions, setSessions] = useState<RemoteSession[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketId, setTicketId] = useState('');

  async function load() {
    const [s, t] = await Promise.all([apiRequest<RemoteSession[]>('/remote-sessions'), apiRequest<Ticket[]>('/tickets')]);
    setSessions(s);
    setTickets(t);
  }
  useEffect(() => { void load(); }, []);

  async function requestSession(e: React.FormEvent) {
    e.preventDefault();
    if (!ticketId) return;
    await apiRequest('/remote-sessions', { method: 'POST', body: JSON.stringify({ ticket_id: ticketId }) });
    setTicketId('');
    await load();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Remote Support Sessions</h1><p className="muted" style={{ margin: 0 }}>Consent-verified remote assistance with Zoho Assist adapter support</p></div>
      </div>
      <form className="card" onSubmit={requestSession} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: 1, minWidth: 240, margin: 0 }}>
          <label htmlFor="rs-tk">Select Ticket for Remote Session</label>
          <select id="rs-tk" className="select" required value={ticketId} onChange={(e) => setTicketId(e.target.value)}>
            <option value="">Choose ticket...</option>
            {tickets.map((t) => <option key={t.ROWID} value={t.ROWID}>{t.ticket_number} – {t.title}</option>)}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">Initiate Consent Request</button>
      </form>
      <DataTable
        rows={sessions}
        keyField={(r) => r.ROWID}
        columns={[
          { key: 'ref', label: 'Session Ref', render: (r) => <span className="mono">{r.external_session_ref}</span> },
          { key: 'prov', label: 'Provider', render: (r) => r.provider.replace(/_/g, ' ') },
          { key: 'con', label: 'User Consent', render: (r) => (r.user_consent ? <StatusBadge value="approved" /> : <StatusBadge value="pending" />) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
    </div>
  );
};

export const MaintenancePage: React.FC = () => {
  const [items, setItems] = useState<MaintenanceSchedule[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', target_type: 'server' as MaintenanceSchedule['target_type'], target_id: 'infra-core', frequency: 'monthly' as MaintenanceSchedule['frequency'], next_due_at: '2026-12-20' });

  async function load() { setItems(await apiRequest<MaintenanceSchedule[]>('/maintenance')); }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/maintenance', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Preventive IT Maintenance</h1><p className="muted" style={{ margin: 0 }}>Scheduled server, network, and asset maintenance checklists</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Schedule Maintenance</button>
      </div>
      <DataTable
        rows={items}
        keyField={(r) => r.ROWID}
        columns={[
          { key: 't', label: 'Title', render: (r) => <strong>{r.title}</strong> },
          { key: 'tgt', label: 'Target', render: (r) => `${r.target_type} (${r.target_id})` },
          { key: 'freq', label: 'Frequency', render: (r) => r.frequency },
          { key: 'due', label: 'Next Due', render: (r) => r.next_due_at },
          { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      <Modal open={open} title="Schedule Maintenance" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="mt-t">Task Title</label><input id="mt-t" className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="mt-f">Frequency</label><select id="mt-f" className="select" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as MaintenanceSchedule['frequency'] })}><option value="one_time">One-time</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option></select></div>
            <div className="field"><label htmlFor="mt-d">Next Due Date</label><input id="mt-d" type="date" className="input" required value={form.next_due_at} onChange={(e) => setForm({ ...form, next_due_at: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Save Schedule</button>
        </form>
      </Modal>
    </div>
  );
};

export const VendorsContractsPage: React.FC = () => {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', contact_name: '', contact_email: '', category: 'Hardware & Cloud' });

  async function load() {
    const [v, c] = await Promise.all([apiRequest<Vendor[]>('/vendors'), apiRequest<Contract[]>('/contracts')]);
    setVendors(v);
    setContracts(c);
  }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/vendors', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Vendors &amp; Service Contracts</h1><p className="muted" style={{ margin: 0 }}>Vendor scorecards, SLAs, and contract expirations</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Add Vendor</button>
      </div>
      <DataTable
        rows={vendors}
        keyField={(r) => r.ROWID}
        columns={[
          { key: 'n', label: 'Vendor', render: (r) => <strong>{r.name}</strong> },
          { key: 'c', label: 'Contact', render: (r) => `${r.contact_name} (${r.contact_email})` },
          { key: 'cat', label: 'Category', render: (r) => r.category },
          { key: 'sc', label: 'Score', render: (r) => `${r.performance_score} / 5` },
          { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      <div className="card">
        <h3 className="card-title">Active Contracts ({contracts.length})</h3>
        {contracts.map((c) => (
          <div key={c.ROWID} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <strong>{c.contract_number}</strong> – {c.title} (Ends {c.end_date}) <StatusBadge value={c.status} />
          </div>
        ))}
      </div>
      <Modal open={open} title="Add IT Vendor" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="vn-n">Vendor Name</label><input id="vn-n" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label htmlFor="vn-c">Contact Name</label><input id="vn-c" className="input" required value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
          <div className="field"><label htmlFor="vn-e">Contact Email</label><input id="vn-e" type="email" className="input" required value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Save Vendor</button>
        </form>
      </Modal>
    </div>
  );
};

export const ProcurementPage: React.FC = () => {
  const [prs, setPrs] = useState<PurchaseRequest[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', item_type: 'hardware' as PurchaseRequest['item_type'], quantity: 5, estimated_cost: 6500, justification: '' });

  async function load() { setPrs(await apiRequest<PurchaseRequest[]>('/procurement')); }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/procurement', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>IT Procurement &amp; Purchase Requests</h1><p className="muted" style={{ margin: 0 }}>Asset procurement, vendor quotes, and budget approvals</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>New Purchase Request</button>
      </div>
      <DataTable
        rows={prs}
        keyField={(r) => r.ROWID}
        columns={[
          { key: 'num', label: 'PR #', render: (r) => <span className="mono">{r.pr_number}</span> },
          { key: 't', label: 'Title', render: (r) => <strong>{r.title}</strong> },
          { key: 'qty', label: 'Qty', render: (r) => r.quantity },
          { key: 'cost', label: 'Est. Cost', render: (r) => `$${r.estimated_cost.toLocaleString()}` },
          { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      <Modal open={open} title="Submit Purchase Request" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="pr-t">Title</label><input id="pr-t" className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="pr-q">Quantity</label><input id="pr-q" type="number" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></div>
            <div className="field"><label htmlFor="pr-c">Estimated Cost ($)</label><input id="pr-c" type="number" className="input" value={form.estimated_cost} onChange={(e) => setForm({ ...form, estimated_cost: Number(e.target.value) })} /></div>
          </div>
          <div className="field"><label htmlFor="pr-j">Business Justification</label><textarea id="pr-j" className="textarea" required value={form.justification} onChange={(e) => setForm({ ...form, justification: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Submit PR</button>
        </form>
      </Modal>
    </div>
  );
};
