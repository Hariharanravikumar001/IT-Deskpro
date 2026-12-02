import React, { useEffect, useState } from 'react';
import { Bot, Plus, Upload } from 'lucide-react';
import { hasPermission } from '@shared/rbac';
import type {
  AICopilotResponse,
  AIKbDraft,
  AIRcaDraft,
  AITriageSuggestion,
  IncidentRecord,
  KnownError,
  ProblemRecord,
  SLAConfiguration,
  Ticket,
  TicketComment,
  TicketHistoryEntry,
  User,
} from '@shared/types';
import { DataTable } from '../../components/ui/DataTable';
import { ErrorBanner, Modal, StatCard, StatusBadge } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';

export const TicketsPage: React.FC = () => {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<{
    ticket: Ticket;
    comments: TicketComment[];
    history: TicketHistoryEntry[];
  } | null>(null);
  const [aiPreview, setAiPreview] = useState<AITriageSuggestion | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    ticket_type: 'incident' as Ticket['ticket_type'],
    category: 'General IT Support',
    priority: 'medium' as Ticket['priority'],
    severity: 'sev3' as Ticket['severity'],
  });
  const [commentBody, setCommentBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [copilotQuestion, setCopilotQuestion] = useState('What diagnostic steps and workarounds apply?');
  const [copilotRes, setCopilotRes] = useState<AICopilotResponse | null>(null);
  const [kbDraftMsg, setKbDraftMsg] = useState<string | null>(null);
  const [csatRating, setCsatRating] = useState(5);
  const [csatComment, setCsatComment] = useState('');
  const [csatMsg, setCsatMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [t, u] = await Promise.all([
        apiRequest<Ticket[]>('/tickets'),
        apiRequest<User[]>('/users').catch(() => []),
      ]);
      setTickets(t);
      setUsers(u);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function openDetail(row: Ticket) {
    const detail = await apiRequest<{
      ticket: Ticket;
      comments: TicketComment[];
      history: TicketHistoryEntry[];
    }>(`/tickets/${row.ROWID}`);
    setSelected(detail);
  }

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/tickets', { method: 'POST', body: JSON.stringify(form) });
      setCreateOpen(false);
      setForm({ title: '', description: '', ticket_type: 'incident', category: 'General IT Support', priority: 'medium', severity: 'sev3' });
      setAiPreview(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    }
  }

  async function runAiCheck() {
    if (!form.title.trim() || !form.description.trim()) return;
    const res = await apiRequest<AITriageSuggestion>('/ai/analyze-ticket', {
      method: 'POST',
      body: JSON.stringify({ title: form.title, description: form.description }),
    });
    setAiPreview(res);
  }

  async function updateTicketField(patch: Partial<Ticket>) {
    if (!selected) return;
    await apiRequest(`/tickets/${selected.ticket.ROWID}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await openDetail(selected.ticket);
    await load();
  }

  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !commentBody.trim()) return;
    await apiRequest(`/tickets/${selected.ticket.ROWID}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body: commentBody, is_internal: isInternal }),
    });
    setCommentBody('');
    await openDetail(selected.ticket);
  }

  async function uploadSampleAttachment(e: React.ChangeEvent<HTMLInputElement>) {
    if (!selected || !e.target.files?.[0]) return;
    const file = e.target.files[0];
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);
    await apiRequest(`/tickets/${selected.ticket.ROWID}/attachments`, {
      method: 'POST',
      body: JSON.stringify({
        file_name: file.name,
        mime_type: file.type || 'text/plain',
        content_base64: base64,
      }),
    });
    await openDetail(selected.ticket);
  }

  async function askCopilot() {
    if (!selected || !copilotQuestion.trim()) return;
    const res = await apiRequest<AICopilotResponse>('/ai/copilot', {
      method: 'POST',
      body: JSON.stringify({ ticket_id: selected.ticket.ROWID, question: copilotQuestion }),
    });
    setCopilotRes(res);
  }

  async function generateKbDraft() {
    if (!selected) return;
    const res = await apiRequest<{ draft: AIKbDraft; saved_article?: { title: string } }>('/ai/generate-kb', {
      method: 'POST',
      body: JSON.stringify({ ticket_id: selected.ticket.ROWID, save_draft: true }),
    });
    setKbDraftMsg(`Saved KB draft "${res.saved_article?.title || res.draft.title}" (status: draft, requires human review).`);
  }

  async function submitCsat(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    await apiRequest(`/tickets/${selected.ticket.ROWID}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ rating: csatRating, comment: csatComment }),
    });
    setCsatMsg('Experience rating recorded.');
    await openDetail(selected.ticket);
    await load();
  }

  const canManage = user ? hasPermission(user.role, 'tickets:manage') : false;
  const canCreate = user ? hasPermission(user.role, 'tickets:create') : false;

  return (
    <div>
      {error && <ErrorBanner message={error} onRetry={load} />}
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Tickets &amp; Hardware/Software Support</h1>
          <p className="muted" style={{ margin: 0 }}>SLA-tracked service requests, incidents, attachments, and escalation</p>
        </div>
        {canCreate && (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> New Ticket
          </button>
        )}
      </div>

      <DataTable
        rows={tickets}
        loading={loading}
        keyField={(r) => r.ROWID}
        searchPlaceholder="Search ticket #, subject, category..."
        searchFields={(r) => `${r.ticket_number} ${r.title} ${r.category} ${r.status}`}
        onRowClick={openDetail}
        columns={[
          { key: 'num', label: 'Ticket #', sortValue: (r) => r.ticket_number, render: (r) => <span className="mono">{r.ticket_number}</span> },
          { key: 'title', label: 'Subject', sortValue: (r) => r.title, render: (r) => <strong>{r.title}</strong> },
          { key: 'type', label: 'Type', render: (r) => <span className="muted">{r.ticket_type.replace(/_/g, ' ')}</span> },
          { key: 'prio', label: 'Priority', sortValue: (r) => r.priority, render: (r) => <StatusBadge value={r.priority} /> },
          { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge value={r.status} /> },
          { key: 'sla', label: 'SLA', render: (r) => (r.sla_breached ? <StatusBadge value="escalated" /> : <StatusBadge value="healthy" />) },
        ]}
      />

      <Modal open={createOpen} title="Create IT Support Ticket" onClose={() => setCreateOpen(false)}>
        <form onSubmit={createTicket}>
          <div className="field">
            <label htmlFor="tk-title">Title</label>
            <input id="tk-title" className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="tk-desc">Description</label>
            <textarea id="tk-desc" className="textarea" rows={3} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="tk-type">Type</label>
              <select id="tk-type" className="select" value={form.ticket_type} onChange={(e) => setForm({ ...form, ticket_type: e.target.value as Ticket['ticket_type'] })}>
                <option value="incident">Incident</option>
                <option value="service_request">Service Request</option>
                <option value="hardware">Hardware</option>
                <option value="software">Software / OS</option>
                <option value="network">Network</option>
                <option value="access">Access</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="tk-prio">Priority</label>
              <select id="tk-prio" className="select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Ticket['priority'] })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          {user && hasPermission(user.role, 'ai:review') && (
            <div style={{ marginBottom: 12 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void runAiCheck()}>
                <Bot size={14} /> Run AI Triage &amp; Duplicate Check
              </button>
              {aiPreview && (
                <div className="card" style={{ marginTop: 8, background: 'var(--brand-tint)' }}>
                  <div style={{ fontWeight: 600 }}>AI Suggestion (Human Review Required)</div>
                  <div className="muted">
                    Category: {aiPreview.suggested_category} • Priority: {aiPreview.suggested_priority} • Similar tickets: {aiPreview.similar_tickets.length}
                  </div>
                  {aiPreview.reasoning_factors && aiPreview.reasoning_factors.length > 0 && (
                    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      Factors: {aiPreview.reasoning_factors.join('; ')}
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ marginTop: 6 }}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        category: aiPreview.suggested_category,
                        priority: aiPreview.suggested_priority,
                        ticket_type: aiPreview.suggested_ticket_type,
                      }))
                    }
                  >
                    Apply Suggestion
                  </button>
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Ticket</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selected)}
        title={selected ? `${selected.ticket.ticket_number}: ${selected.ticket.title}` : ''}
        onClose={() => {
          setSelected(null);
          setCopilotRes(null);
          setKbDraftMsg(null);
          setCsatMsg(null);
        }}
      >
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <StatusBadge value={selected.ticket.status} />
              <StatusBadge value={selected.ticket.priority} />
              <span className="muted">Resolution due: {selected.ticket.resolution_due_at?.slice(0, 16) || 'N/A'}</span>
            </div>
            <p style={{ margin: 0 }}>{selected.ticket.description}</p>

            {canManage && (
              <div className="form-grid" style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8 }}>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="dt-status">Status</label>
                  <select
                    id="dt-status"
                    className="select"
                    value={selected.ticket.status}
                    onChange={(e) => void updateTicketField({ status: e.target.value as Ticket['status'] })}
                  >
                    <option value="new">New</option>
                    <option value="triaged">Triaged</option>
                    <option value="in_progress">In Progress</option>
                    <option value="pending_user">Pending User</option>
                    <option value="escalated">Escalated</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="dt-assignee">Assignee</label>
                  <select
                    id="dt-assignee"
                    className="select"
                    value={selected.ticket.assignee_id || ''}
                    onChange={(e) => void updateTicketField({ assignee_id: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.ROWID} value={u.ROWID}>{u.full_name} ({u.role})</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Upload Attachment (Stratus)
                <input type="file" hidden onChange={(e) => void uploadSampleAttachment(e)} />
              </label>
            </div>

            {user && hasPermission(user.role, 'ai:review') && (
              <div className="card" style={{ background: 'var(--bg-subtle)', padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong><Bot size={14} /> AI Troubleshooting Copilot (Human Review Required)</strong>
                  {hasPermission(user.role, 'kb:manage') && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void generateKbDraft()}>
                      Draft KB Article
                    </button>
                  )}
                </div>
                {kbDraftMsg && <div className="badge badge-info" style={{ marginBottom: 8 }}>{kbDraftMsg}</div>}
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="input" value={copilotQuestion} onChange={(e) => setCopilotQuestion(e.target.value)} />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void askCopilot()}>Ask Copilot</button>
                </div>
                {copilotRes && (
                  <div style={{ marginTop: 10, fontSize: 13 }}>
                    <div style={{ fontWeight: 600 }}>Recommended Action: {copilotRes.recommended_next_action}</div>
                    <ul style={{ margin: '6px 0', paddingLeft: 18 }}>
                      {copilotRes.diagnostic_steps.map((step, idx) => <li key={idx}>{step}</li>)}
                    </ul>
                    {copilotRes.matched_known_errors.length > 0 && (
                      <div className="muted">Known Errors: {copilotRes.matched_known_errors.map((k) => `${k.title} (${k.workaround})`).join('; ')}</div>
                    )}
                  </div>
                )}
              </div>
            )}

            {(selected.ticket.status === 'resolved' || selected.ticket.status === 'closed') && (
              <div className="card" style={{ padding: 12 }}>
                <strong>Employee Experience Feedback (CSAT)</strong>
                {csatMsg && <div className="badge badge-success" style={{ marginTop: 6 }}>{csatMsg}</div>}
                <form onSubmit={submitCsat} style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <select className="select" value={csatRating} onChange={(e) => setCsatRating(Number(e.target.value))} style={{ maxWidth: 130 }}>
                    <option value={5}>5 - Excellent</option>
                    <option value={4}>4 - Good</option>
                    <option value={3}>3 - Neutral</option>
                    <option value={2}>2 - Poor</option>
                    <option value={1}>1 - Very Poor</option>
                  </select>
                  <input className="input" value={csatComment} onChange={(e) => setCsatComment(e.target.value)} placeholder="Feedback comment..." style={{ flex: 1 }} />
                  <button type="submit" className="btn btn-secondary btn-sm">Submit CSAT</button>
                </form>
              </div>
            )}

            <div>
              <strong>Comments ({selected.comments.length})</strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                {selected.comments.map((c) => (
                  <div key={c.ROWID} style={{ padding: 10, borderRadius: 6, background: c.is_internal ? 'var(--status-warning-bg)' : 'var(--bg-subtle)' }}>
                    <div className="muted" style={{ fontSize: 11 }}>{c.author_name || c.author_id} {c.is_internal ? '(Internal Note)' : ''}</div>
                    <div>{c.body}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={addComment} style={{ marginTop: 10 }}>
                <textarea className="textarea" rows={2} value={commentBody} onChange={(e) => setCommentBody(e.target.value)} placeholder="Write an update..." />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  {canManage ? (
                    <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} /> Internal Engineering Note
                    </label>
                  ) : <span />}
                  <button type="submit" className="btn btn-primary btn-sm">Post Comment</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export const IncidentsPage: React.FC = () => {
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [clusters, setClusters] = useState<Array<{
    cluster_key: string;
    reason: string;
    tickets: Array<{ ROWID: string; ticket_number: string; title: string; priority: string; status: string }>;
    recommended_action: string;
  }>>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    ticket_id: '',
    impact: 'high' as IncidentRecord['impact'],
    urgency: 'high' as IncidentRecord['urgency'],
    is_major_incident: false,
    bridge_channel: '',
    business_impact_summary: '',
  });

  async function load() {
    const [inc, tk, corr] = await Promise.all([
      apiRequest<IncidentRecord[]>('/incidents'),
      apiRequest<Ticket[]>('/tickets'),
      apiRequest<typeof clusters>('/incidents/correlate').catch(() => []),
    ]);
    setIncidents(inc);
    setTickets(tk);
    setClusters(corr);
  }

  useEffect(() => {
    void load();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/incidents', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Incident &amp; Major Incident Management</h1>
          <p className="muted" style={{ margin: 0 }}>Impact/urgency assessment, major incident declaration, and resolution verification</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Declare Incident</button>
      </div>
      {clusters.length > 0 && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 8 }}>Automated Incident Correlation Clusters ({clusters.length})</h3>
          {clusters.map((c) => (
            <div key={c.cluster_key} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <div><strong>{c.reason}</strong> — {c.tickets.length} related open tickets</div>
              <div className="muted" style={{ fontSize: 12 }}>
                Tickets: {c.tickets.map((t) => `${t.ticket_number} (${t.priority})`).join(', ')} • {c.recommended_action}
              </div>
            </div>
          ))}
        </div>
      )}
      <DataTable
        rows={incidents}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.ticket_id} ${r.business_impact_summary}`}
        columns={[
          { key: 'ticket', label: 'Ticket ID', render: (r) => <span className="mono">{r.ticket_id}</span> },
          { key: 'impact', label: 'Impact', render: (r) => <StatusBadge value={r.impact} /> },
          { key: 'urgency', label: 'Urgency', render: (r) => <StatusBadge value={r.urgency} /> },
          { key: 'major', label: 'Major Incident', render: (r) => (r.is_major_incident ? <StatusBadge value="critical" /> : <StatusBadge value="low" />) },
          { key: 'summary', label: 'Business Impact', render: (r) => r.business_impact_summary },
        ]}
      />
      <Modal open={open} title="Register / Escalate Incident" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="inc-tk">Linked Ticket</label>
            <select id="inc-tk" className="select" required value={form.ticket_id} onChange={(e) => setForm({ ...form, ticket_id: e.target.value })}>
              <option value="">Select ticket...</option>
              {tickets.map((t) => <option key={t.ROWID} value={t.ROWID}>{t.ticket_number} – {t.title}</option>)}
            </select>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="inc-imp">Impact</label>
              <select id="inc-imp" className="select" value={form.impact} onChange={(e) => setForm({ ...form, impact: e.target.value as IncidentRecord['impact'] })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="inc-urg">Urgency</label>
              <select id="inc-urg" className="select" value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value as IncidentRecord['urgency'] })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={form.is_major_incident} onChange={(e) => setForm({ ...form, is_major_incident: e.target.checked })} />
              Declare as Major Incident (requires Commander)
            </label>
          </div>
          <div className="field">
            <label htmlFor="inc-sum">Business Impact Summary</label>
            <textarea id="inc-sum" className="textarea" rows={3} required value={form.business_impact_summary} onChange={(e) => setForm({ ...form, business_impact_summary: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary">Save Incident</button>
        </form>
      </Modal>
    </div>
  );
};

export const ProblemsPage: React.FC = () => {
  const { user } = useAuth();
  const [problems, setProblems] = useState<ProblemRecord[]>([]);
  const [knownErrors, setKnownErrors] = useState<KnownError[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', root_cause: '', workaround: '' });
  const [rcaDraft, setRcaDraft] = useState<AIRcaDraft | null>(null);
  const [rcaSummary, setRcaSummary] = useState('');

  async function load() {
    const [p, ke] = await Promise.all([
      apiRequest<ProblemRecord[]>('/problems'),
      apiRequest<KnownError[]>('/known-errors'),
    ]);
    setProblems(p);
    setKnownErrors(ke);
  }
  useEffect(() => { void load(); }, []);

  async function createProblem(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/problems', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    setForm({ title: '', description: '', root_cause: '', workaround: '' });
    await load();
  }

  async function runRcaAssistant(problemId?: string) {
    const res = await apiRequest<AIRcaDraft>('/ai/root-cause', {
      method: 'POST',
      body: JSON.stringify(problemId ? { problem_id: problemId } : { summary: rcaSummary || 'Recurring service latency' }),
    });
    setRcaDraft(res);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Problem Management &amp; Known Error Database</h1>
          <p className="muted" style={{ margin: 0 }}>Root cause analysis, workarounds, and permanent fixes</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>New Problem Record</button>
      </div>
      {user && hasPermission(user.role, 'ai:review') && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 8 }}><Bot size={14} /> AI Root Cause Analysis Assistant (Human Review Required)</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={rcaSummary}
              onChange={(e) => setRcaSummary(e.target.value)}
              placeholder="Describe recurring symptoms or click Analyze on a problem row..."
            />
            <button type="button" className="btn btn-secondary" onClick={() => void runRcaAssistant()}>Analyze Symptoms</button>
          </div>
          {rcaDraft && (
            <div style={{ marginTop: 10, fontSize: 13 }}>
              <div><strong>Probable Causes:</strong> {rcaDraft.probable_causes.join(' | ')}</div>
              <div><strong>Recommended Workaround:</strong> {rcaDraft.recommended_workaround}</div>
              {rcaDraft.contributing_changes.length > 0 && (
                <div className="muted">Related Recent Changes: {rcaDraft.contributing_changes.map((c) => `${c.change_number} (${c.title})`).join(', ')}</div>
              )}
            </div>
          )}
        </div>
      )}
      <DataTable
        rows={problems}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.problem_number} ${r.title} ${r.root_cause || ''}`}
        columns={[
          { key: 'num', label: 'Problem #', render: (r) => <span className="mono">{r.problem_number}</span> },
          { key: 'title', label: 'Title', render: (r) => <strong>{r.title}</strong> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          { key: 'wa', label: 'Workaround', render: (r) => r.workaround || 'Pending RCA' },
          ...(user && hasPermission(user.role, 'ai:review')
            ? [{
                key: 'rca',
                label: 'AI RCA',
                render: (r: ProblemRecord) => (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void runRcaAssistant(r.ROWID)}>
                    Analyze RCA
                  </button>
                ),
              }]
            : []),
        ]}
      />
      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 10 }}>Known Errors ({knownErrors.length})</h3>
        {knownErrors.map((ke) => (
          <div key={ke.ROWID} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <strong>{ke.title}</strong>
            <div className="muted">Workaround: {ke.workaround}</div>
          </div>
        ))}
      </div>
      <Modal open={open} title="Create Problem Record" onClose={() => setOpen(false)}>
        <form onSubmit={createProblem}>
          <div className="field"><label htmlFor="prb-t">Title</label><input id="prb-t" className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="prb-d">Description</label><textarea id="prb-d" className="textarea" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="field"><label htmlFor="prb-rc">Suspected Root Cause</label><input id="prb-rc" className="input" value={form.root_cause} onChange={(e) => setForm({ ...form, root_cause: e.target.value })} /></div>
          <div className="field"><label htmlFor="prb-wa">Workaround</label><input id="prb-wa" className="input" value={form.workaround} onChange={(e) => setForm({ ...form, workaround: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Create Problem</button>
        </form>
      </Modal>
    </div>
  );
};

export const SlaPage: React.FC = () => {
  const [slas, setSlas] = useState<SLAConfiguration[]>([]);
  const [risks, setRisks] = useState<Array<{
    ticket_id: string;
    ticket_number: string;
    title: string;
    priority: string;
    pct_elapsed: number;
    minutes_remaining: number;
    risk_level: string;
  }>>([]);
  const [evalMsg, setEvalMsg] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', priority: 'high' as SLAConfiguration['priority'], response_minutes: 30, resolution_minutes: 240 });

  async function load() {
    const [s, r] = await Promise.all([
      apiRequest<SLAConfiguration[]>('/slas'),
      apiRequest<typeof risks>('/slas/risks').catch(() => []),
    ]);
    setSlas(s);
    setRisks(r);
  }
  useEffect(() => { void load(); }, []);

  async function runEvaluate() {
    const res = await apiRequest<{ breached: number }>('/slas/evaluate', { method: 'POST' });
    setEvalMsg(`SLA evaluation run completed. New breaches flagged: ${res.breached}.`);
    await load();
  }

  async function runPredict() {
    const res = await apiRequest<{ at_risk_count: number; risks: typeof risks }>('/slas/predict', { method: 'POST' });
    setRisks(res.risks);
    setEvalMsg(`Predictive SLA scan completed. At-risk tickets >=75% elapsed: ${res.at_risk_count}.`);
  }

  async function createSla(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/slas', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>SLA Policies &amp; Escalation Engine</h1>
          <p className="muted" style={{ margin: 0 }}>Response/resolution targets, predictive risk alerts, and breach evaluation</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => void runPredict()}>Predict SLA Risks</button>
          <button type="button" className="btn btn-secondary" onClick={() => void runEvaluate()}>Evaluate Breaches Now</button>
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>New SLA Policy</button>
        </div>
      </div>
      {evalMsg && <div className="badge badge-info" style={{ padding: 10 }}>{evalMsg}</div>}
      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 10 }}>Predictive SLA Alerts ({risks.length})</h3>
        {risks.length === 0 ? (
          <div className="muted">No active tickets currently at predictive risk.</div>
        ) : (
          risks.map((r) => (
            <div key={r.ticket_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <div>
                <strong className="mono">{r.ticket_number}</strong> {r.title}
                <div className="muted" style={{ fontSize: 12 }}>{r.priority} • {r.pct_elapsed}% elapsed • {r.minutes_remaining}m remaining</div>
              </div>
              <StatusBadge value={r.risk_level} />
            </div>
          ))
        )}
      </div>
      <div className="kpi-grid">
        {slas.map((s) => (
          <StatCard
            key={s.ROWID}
            label={`${s.name} (${s.priority})`}
            value={`${s.response_minutes}m / ${s.resolution_minutes}m`}
            hint="Response target / Resolution target"
          />
        ))}
      </div>
      <Modal open={open} title="Create Custom SLA Policy" onClose={() => setOpen(false)}>
        <form onSubmit={createSla}>
          <div className="field"><label htmlFor="sla-n">Policy Name</label><input id="sla-n" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="sla-p">Priority</label>
              <select id="sla-p" className="select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as SLAConfiguration['priority'] })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
              </select>
            </div>
            <div className="field"><label htmlFor="sla-r">Response (mins)</label><input id="sla-r" type="number" className="input" value={form.response_minutes} onChange={(e) => setForm({ ...form, response_minutes: Number(e.target.value) })} /></div>
            <div className="field"><label htmlFor="sla-res">Resolution (mins)</label><input id="sla-res" type="number" className="input" value={form.resolution_minutes} onChange={(e) => setForm({ ...form, resolution_minutes: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Save SLA Policy</button>
        </form>
      </Modal>
    </div>
  );
};
