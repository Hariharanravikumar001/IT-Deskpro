import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasPermission, ROLE_DEFINITIONS } from '@shared/rbac';
import type {
  ApprovalRecord,
  Asset,
  ITService,
  IncidentRecord,
  KnowledgeArticle,
  MaintenanceSchedule,
  MonitoringEvent,
  RemoteSession,
  SupportedLocale,
  Ticket,
} from '@shared/types';
import { ErrorBanner, LoadingState, MiniBarChart, StatCard, StatusBadge } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { PORTAL_COPY } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';

export const RoleDashboardPage: React.FC = () => {
  const { user, organization } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      apiRequest<Ticket[]>('/tickets').catch(() => []),
      apiRequest<ApprovalRecord[]>('/approvals').catch(() => []),
      apiRequest<Asset[]>('/assets').catch(() => []),
      hasPermission(user.role, 'tickets:read_all')
        ? apiRequest<IncidentRecord[]>('/incidents').catch(() => [])
        : Promise.resolve([]),
      hasPermission(user.role, 'tickets:read_all')
        ? apiRequest<MaintenanceSchedule[]>('/maintenance').catch(() => [])
        : Promise.resolve([]),
    ])
      .then(([t, ap, as, inc, maint]) => {
        setTickets(t);
        setApprovals(ap);
        setAssets(as);
        setIncidents(inc);
        setMaintenance(maint);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user || !organization) return null;
  if (loading) return <LoadingState label="Loading role workspace..." />;

  const roleDef = ROLE_DEFINITIONS[user.role];
  const openTickets = tickets.filter((t) => !['resolved', 'closed'].includes(t.status));
  const breached = tickets.filter((t) => t.sla_breached);
  const pendingApprovals = approvals.filter((a) => a.decision === 'pending');
  const majorIncidents = incidents.filter((i) => i.is_major_incident);

  const statusMap = tickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, {});

  const priorityMap = tickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.priority] = (acc[t.priority] || 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      {error && <ErrorBanner message={error} />}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>{roleDef.dashboardTitle}</h1>
            <p className="muted" style={{ margin: 0 }}>
              {roleDef.description}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <StatusBadge value={organization.plan_tier} />
            <Link to="/app/tickets" className="btn btn-primary btn-sm">
              Open Ticket Queue
            </Link>
          </div>
        </div>
      </div>

      {/* Role-Specific KPI Widgets */}
      <div className="kpi-grid">
        <StatCard label="Visible Open Tickets" value={openTickets.length} hint={`${tickets.length} total in scope`} />
        <StatCard
          label="SLA Breaches"
          value={breached.length}
          tone={breached.length > 0 ? 'danger' : 'success'}
          hint="Real-time Data Store evaluation"
        />
        {(hasPermission(user.role, 'changes:approve') ||
          hasPermission(user.role, 'access:approve') ||
          hasPermission(user.role, 'procurement:approve')) && (
          <StatCard
            label="Pending Approvals"
            value={pendingApprovals.length}
            tone={pendingApprovals.length > 0 ? 'warning' : 'default'}
          />
        )}
        {hasPermission(user.role, 'assets:read') && (
          <StatCard label="Tracked Assets" value={assets.length} hint={`${assets.filter((a) => a.status === 'assigned').length} assigned`} />
        )}
        {hasPermission(user.role, 'incidents:major') && (
          <StatCard
            label="Major Incidents"
            value={majorIncidents.length}
            tone={majorIncidents.length > 0 ? 'danger' : 'default'}
          />
        )}
        {hasPermission(user.role, 'maintenance:manage') && (
          <StatCard label="Maintenance Schedules" value={maintenance.length} />
        )}
      </div>

      <div className="two-col" style={{ marginBottom: 20 }}>
        <MiniBarChart title="Tickets by Status" data={statusMap} />
        <MiniBarChart title="Tickets by Priority" data={priorityMap} />
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Role Capabilities &amp; Quick Navigation</h3>
          <span className="muted">{roleDef.permissions.length} granted backend permissions</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {roleDef.navSections.map((sec) => (
            <Link key={sec} to={`/app/${sec === 'organizations' ? 'organization' : sec}`} className="btn btn-secondary btn-sm">
              {sec.replace(/-/g, ' ')}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export const EmployeePortalPage: React.FC = () => {
  const { user } = useAuth();
  const locale: SupportedLocale = user?.preferred_language || 'en';
  const copy = PORTAL_COPY[locale] || PORTAL_COPY.en;

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [services, setServices] = useState<ITService[]>([]);
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [sessions, setSessions] = useState<RemoteSession[]>([]);
  const [kbQuery, setKbQuery] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ticketType, setTicketType] = useState<Ticket['ticket_type']>('service_request');
  const [priority, setPriority] = useState<Ticket['priority']>('medium');
  const [notice, setNotice] = useState<string | null>(null);

  // #14 Conversational IT Virtual Assistant state
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantResult, setAssistantResult] = useState<{
    reply: string;
    matched_tickets: Array<{ ROWID: string; ticket_number: string; title: string; status: string }>;
    matched_kb: Array<{ ROWID: string; title: string; category: string }>;
    suggested_ticket_draft?: { title: string; ticket_type: string; priority: string };
  } | null>(null);

  async function load() {
    const [t, s, k, r] = await Promise.all([
      apiRequest<Ticket[]>('/tickets'),
      apiRequest<ITService[]>('/services'),
      apiRequest<KnowledgeArticle[]>('/kb'),
      apiRequest<RemoteSession[]>('/remote-sessions'),
    ]);
    setTickets(t);
    setServices(s.filter((x) => x.catalog_enabled));
    setArticles(k);
    setSessions(r);
  }

  useEffect(() => {
    void load();
  }, []);

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/tickets', {
      method: 'POST',
      body: JSON.stringify({ title, description, ticket_type: ticketType, priority }),
    });
    setTitle('');
    setDescription('');
    setNotice('Support request submitted and SLA clock started.');
    await load();
  }

  async function grantConsent(sessionId: string, granted: boolean) {
    await apiRequest(`/remote-sessions/${sessionId}/consent`, {
      method: 'POST',
      body: JSON.stringify({ granted }),
    });
    await load();
  }

  async function askAssistant(e: React.FormEvent) {
    e.preventDefault();
    if (!assistantInput.trim()) return;
    setAssistantLoading(true);
    try {
      const res = await apiRequest<NonNullable<typeof assistantResult>>('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message: assistantInput }),
      });
      setAssistantResult(res);
    } finally {
      setAssistantLoading(false);
    }
  }

  async function createTicketFromAssistant() {
    if (!assistantResult?.suggested_ticket_draft) return;
    const draft = assistantResult.suggested_ticket_draft;
    await apiRequest('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        title: draft.title,
        description: assistantInput || draft.title,
        ticket_type: draft.ticket_type,
        priority: draft.priority,
      }),
    });
    setNotice('Support ticket created from Virtual Assistant draft.');
    setAssistantResult(null);
    setAssistantInput('');
    await load();
  }

  const matchingKb = articles.filter((a) =>
    !kbQuery.trim()
      ? true
      : `${a.title} ${a.content_md}`.toLowerCase().includes(kbQuery.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {notice && <div className="badge badge-success" style={{ padding: 10 }}>{notice}</div>}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">{copy.virtualAssistant}</h2>
          <span className="badge badge-neutral">{locale.toUpperCase()}</span>
        </div>
        <form onSubmit={askAssistant} style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            value={assistantInput}
            onChange={(e) => setAssistantInput(e.target.value)}
            placeholder={copy.askPlaceholder}
          />
          <button type="submit" className="btn btn-primary" disabled={assistantLoading}>
            {assistantLoading ? '...' : copy.send}
          </button>
        </form>
        {assistantResult && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: 'var(--bg-muted, #f8fafc)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ marginBottom: 8 }}>{assistantResult.reply}</div>
            {assistantResult.matched_tickets.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {assistantResult.matched_tickets.map((t) => (
                  <span key={t.ROWID} className="badge badge-neutral">
                    {t.ticket_number}: {t.title} ({t.status})
                  </span>
                ))}
              </div>
            )}
            {assistantResult.matched_kb.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {assistantResult.matched_kb.map((k) => (
                  <span key={k.ROWID} className="badge badge-info">KB: {k.title}</span>
                ))}
              </div>
            )}
            {assistantResult.suggested_ticket_draft && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void createTicketFromAssistant()}>
                Create Suggested Ticket ({assistantResult.suggested_ticket_draft.priority})
              </button>
            )}
          </div>
        )}
      </div>

      <div className="two-col">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>{copy.submitRequest}</h2>
          <form onSubmit={submitTicket}>
            <div className="field">
              <label htmlFor="sp-title">Subject</label>
              <input id="sp-title" className="input" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Unable to connect to corporate VPN" />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="sp-type">Request Type</label>
                <select id="sp-type" className="select" value={ticketType} onChange={(e) => setTicketType(e.target.value as Ticket['ticket_type'])}>
                  <option value="service_request">IT Service Request</option>
                  <option value="incident">Incident / Outage</option>
                  <option value="hardware">Hardware Support</option>
                  <option value="software">Software / OS</option>
                  <option value="network">Network / VPN</option>
                  <option value="access">Access &amp; Permissions</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="sp-prio">Urgency / Priority</label>
                <select id="sp-prio" className="select" value={priority} onChange={(e) => setPriority(e.target.value as Ticket['priority'])}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="sp-desc">Details</label>
              <textarea id="sp-desc" className="textarea" rows={3} required value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">{copy.submitBtn}</button>
          </form>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>{copy.searchKb}</h2>
          <input
            type="search"
            className="input"
            placeholder="Search troubleshooting guides & FAQs..."
            value={kbQuery}
            onChange={(e) => setKbQuery(e.target.value)}
            style={{ marginBottom: 12 }}
          />
          {matchingKb.length === 0 ? (
            <div className="muted">No published KB articles match your query yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {matchingKb.slice(0, 5).map((a) => (
                <div key={a.ROWID} style={{ padding: 10, border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                  <div style={{ fontWeight: 600 }}>{a.title}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{a.category} • v{a.version}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {sessions.filter((s) => s.status === 'requested').length > 0 && (
        <div className="card" style={{ borderColor: 'var(--brand-primary)' }}>
          <h3 className="card-title">Remote Support Consent Requests</h3>
          {sessions
            .filter((s) => s.status === 'requested')
            .map((s) => (
              <div key={s.ROWID} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                <span>Session <strong className="mono">{s.external_session_ref}</strong> awaiting your consent</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void grantConsent(s.ROWID, true)}>Approve Consent</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void grantConsent(s.ROWID, false)}>Decline</button>
                </div>
              </div>
            ))}
        </div>
      )}

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{copy.serviceCatalog}</h3>
            <Link to="/app/catalog" className="btn btn-secondary btn-sm">Browse All</Link>
          </div>
          {services.map((svc) => (
            <div key={svc.ROWID} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <strong>{svc.name}</strong>
              <div className="muted">{svc.category}</div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{copy.myRecentTickets} ({tickets.length})</h3>
            <Link to="/app/tickets" className="btn btn-secondary btn-sm">View All</Link>
          </div>
          {tickets.slice(0, 6).map((t) => (
            <div key={t.ROWID} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span><strong className="mono">{t.ticket_number}</strong> {t.title}</span>
              <StatusBadge value={t.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const CommandCenterPage: React.FC = () => {
  const { user } = useAuth();
  const [health, setHealth] = useState<{
    services: ITService[];
    servers_summary: { total: number; healthy: number; degraded: number; offline: number };
    open_monitoring_events?: number;
    predictive_sla_risks?: Array<{
      ticket_id: string;
      ticket_number: string;
      title: string;
      priority: string;
      pct_elapsed: number;
      minutes_remaining: number;
      risk_level: string;
    }>;
    integrations: Array<{ provider: string; status: string; message: string }>;
    telemetry_note: string;
  } | null>(null);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [events, setEvents] = useState<MonitoringEvent[]>([]);
  const [source, setSource] = useState('Zabbix Agent');
  const [ciType, setCiType] = useState<MonitoringEvent['ci_type']>('server');
  const [ciId, setCiId] = useState('srv-core-01');
  const [severity, setSeverity] = useState<MonitoringEvent['severity']>('high');
  const [metricName, setMetricName] = useState('cpu_utilization');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const [h, inc, ev] = await Promise.all([
        apiRequest<typeof health>('/analytics/service-health'),
        apiRequest<IncidentRecord[]>('/incidents').catch(() => []),
        apiRequest<MonitoringEvent[]>('/events').catch(() => []),
      ]);
      setHealth(h);
      setIncidents(inc);
      setEvents(ev);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load command center');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function ingestEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    const res = await apiRequest<{ event: MonitoringEvent; auto_created_ticket?: { ticket_number: string } | null; correlated_to?: string }>('/events/ingest', {
      method: 'POST',
      body: JSON.stringify({ source, ci_type: ciType, ci_id: ciId, severity, metric_name: metricName, message }),
    });
    setNotice(
      res.auto_created_ticket
        ? `Event ingested and auto-created ticket ${res.auto_created_ticket.ticket_number}.`
        : res.correlated_to
          ? `Event correlated to existing ticket.`
          : 'Monitoring event recorded.'
    );
    setMessage('');
    await load();
  }

  async function acknowledgeEvent(id: string) {
    await apiRequest(`/events/${id}/acknowledge`, { method: 'POST' });
    await load();
  }

  if (error) return <ErrorBanner message={error} />;
  if (!health) return <LoadingState label="Loading IT Operations Command Center..." />;

  const canIngest = Boolean(
    user &&
      (hasPermission(user.role, 'servers:manage') ||
        hasPermission(user.role, 'network:manage') ||
        hasPermission(user.role, 'incidents:major') ||
        hasPermission(user.role, 'automation:manage'))
  );
  const canAck = Boolean(user && hasPermission(user.role, 'tickets:manage'));
  const risks = health.predictive_sla_risks || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <h2 className="card-title">IT Operations Command Center &amp; Major Incident Bridge</h2>
        <p className="muted" style={{ marginBottom: 0 }}>{health.telemetry_note}</p>
      </div>

      {notice && <div className="badge badge-success" style={{ padding: 10 }}>{notice}</div>}

      <div className="kpi-grid">
        <StatCard label="Major Incidents" value={incidents.filter((i) => i.is_major_incident).length} tone="danger" />
        <StatCard label="Open Monitoring Events" value={health.open_monitoring_events ?? events.filter((e) => e.status === 'open').length} tone="warning" />
        <StatCard label="Predictive SLA Risks" value={risks.length} tone={risks.length > 0 ? 'danger' : 'success'} />
        <StatCard label="Healthy Servers" value={`${health.servers_summary.healthy} / ${health.servers_summary.total}`} tone="success" />
        <StatCard label="Connected Zoho Adapters" value={health.integrations.filter((i) => i.status === 'connected').length} />
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>Predictive SLA Alert Watchlist</h3>
          {risks.length === 0 ? (
            <div className="muted">No active tickets above the 75% SLA elapsed threshold.</div>
          ) : (
            risks.map((r) => (
              <div key={r.ticket_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <strong className="mono">{r.ticket_number}</strong> {r.title}
                  <div className="muted" style={{ fontSize: 12 }}>{r.pct_elapsed}% elapsed • {r.minutes_remaining}m remaining</div>
                </div>
                <StatusBadge value={r.risk_level} />
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>Event-to-Incident Automation Stream</h3>
          {canIngest && (
            <form onSubmit={ingestEvent} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              <input className="input" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" required />
              <select className="select" value={ciType} onChange={(e) => setCiType(e.target.value as MonitoringEvent['ci_type'])}>
                <option value="server">Server</option>
                <option value="network">Network</option>
                <option value="service">Service</option>
                <option value="asset">Asset</option>
              </select>
              <input className="input" value={ciId} onChange={(e) => setCiId(e.target.value)} placeholder="CI ID" required />
              <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value as MonitoringEvent['severity'])}>
                <option value="info">info</option>
                <option value="warning">warning</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
              <input className="input" value={metricName} onChange={(e) => setMetricName(e.target.value)} placeholder="Metric name" required />
              <input className="input" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Alert message (high/critical auto-tickets)" required />
              <button type="submit" className="btn btn-primary btn-sm" style={{ gridColumn: 'span 2' }}>Ingest Monitoring Event</button>
            </form>
          )}
          {events.length === 0 ? (
            <div className="muted">No monitoring events ingested yet.</div>
          ) : (
            events.slice(0, 6).map((ev) => (
              <div key={ev.ROWID} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', gap: 8 }}>
                <div>
                  <div><strong>{ev.source}</strong> • <span className="mono">{ev.ci_id}</span> ({ev.metric_name})</div>
                  <div className="muted" style={{ fontSize: 12 }}>{ev.message}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <StatusBadge value={ev.severity} />
                  <StatusBadge value={ev.status} />
                  {canAck && ev.status === 'open' && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void acknowledgeEvent(ev.ROWID)}>Acknowledge</button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>Service Health Matrix</h3>
          {health.services.map((s) => (
            <div key={s.ROWID} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span>{s.name}</span>
              <StatusBadge value={s.status} />
            </div>
          ))}
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>Live Integration Adapter Status</h3>
          {health.integrations.map((i) => (
            <div key={i.provider} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <span className="mono">{i.provider}</span>
              <StatusBadge value={i.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
