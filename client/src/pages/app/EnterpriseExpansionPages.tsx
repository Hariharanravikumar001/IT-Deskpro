import React, { useEffect, useState } from 'react';
import { hasPermission } from '@shared/rbac';
import type {
  AccessCertification,
  Asset,
  EquipmentReservation,
  PrivilegedAccessRequest,
  SecurityIncident,
  SupportAppointment,
  User,
  VulnerabilityRecord,
} from '@shared/types';
import { DataTable } from '../../components/ui/DataTable';
import { ErrorBanner, Modal, StatCard, StatusBadge } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';

export const AppointmentsReservationsPage: React.FC = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<SupportAppointment[]>([]);
  const [reservations, setReservations] = useState<EquipmentReservation[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [apptForm, setApptForm] = useState({ topic: '', mode: 'in_person' as SupportAppointment['mode'], scheduled_at: '2026-12-10T10:00', duration_minutes: 30 });
  const [resForm, setResForm] = useState({ asset_id: '', start_date: '2026-12-10', end_date: '2026-12-14', purpose: '' });

  async function load() {
    try {
      const [a, r, as] = await Promise.all([
        apiRequest<SupportAppointment[]>('/appointments'),
        apiRequest<EquipmentReservation[]>('/reservations'),
        apiRequest<Asset[]>('/assets').catch(() => []),
      ]);
      setAppointments(a);
      setReservations(r);
      setAssets(as);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load scheduling records');
    }
  }
  useEffect(() => { void load(); }, []);

  async function bookAppt(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/appointments', { method: 'POST', body: JSON.stringify(apptForm) });
      setApptForm({ topic: '', mode: 'in_person', scheduled_at: '2026-12-10T10:00', duration_minutes: 30 });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
    }
  }

  async function reserveAsset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/reservations', { method: 'POST', body: JSON.stringify(resForm) });
      setResForm({ asset_id: '', start_date: '2026-12-10', end_date: '2026-12-14', purpose: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reservation failed');
    }
  }

  const canManageAssets = user ? hasPermission(user.role, 'assets:manage') : false;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {error && <ErrorBanner message={error} />}
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>IT Support Appointments &amp; Equipment Reservations</h1>
          <p className="muted" style={{ margin: 0 }}>Book IT helpdesk slots and reserve loaner hardware with conflict validation</p>
        </div>
      </div>

      <div className="two-col">
        <form className="card" onSubmit={bookAppt}>
          <h3 className="card-title" style={{ marginBottom: 12 }}>Book Support Appointment</h3>
          <div className="field"><label htmlFor="ap-top">Topic</label><input id="ap-top" className="input" required value={apptForm.topic} onChange={(e) => setApptForm({ ...apptForm, topic: e.target.value })} placeholder="Laptop battery swap / VPN setup" /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="ap-mode">Mode</label><select id="ap-mode" className="select" value={apptForm.mode} onChange={(e) => setApptForm({ ...apptForm, mode: e.target.value as SupportAppointment['mode'] })}><option value="in_person">In-Person IT Desk</option><option value="remote">Remote Session</option></select></div>
            <div className="field"><label htmlFor="ap-dt">Date &amp; Time</label><input id="ap-dt" type="datetime-local" className="input" required value={apptForm.scheduled_at} onChange={(e) => setApptForm({ ...apptForm, scheduled_at: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Book Appointment</button>
        </form>

        <form className="card" onSubmit={reserveAsset}>
          <h3 className="card-title" style={{ marginBottom: 12 }}>Reserve Loaner IT Equipment</h3>
          <div className="field">
            <label htmlFor="rs-as">Equipment Asset</label>
            <select id="rs-as" className="select" required value={resForm.asset_id} onChange={(e) => setResForm({ ...resForm, asset_id: e.target.value })}>
              <option value="">Select available asset...</option>
              {assets.map((a) => <option key={a.ROWID} value={a.ROWID}>{a.asset_tag} – {a.name} ({a.status})</option>)}
            </select>
          </div>
          <div className="form-grid">
            <div className="field"><label htmlFor="rs-s">Start Date</label><input id="rs-s" type="date" className="input" required value={resForm.start_date} onChange={(e) => setResForm({ ...resForm, start_date: e.target.value })} /></div>
            <div className="field"><label htmlFor="rs-e">End Date</label><input id="rs-e" type="date" className="input" required value={resForm.end_date} onChange={(e) => setResForm({ ...resForm, end_date: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="rs-p">Purpose</label><input id="rs-p" className="input" required value={resForm.purpose} onChange={(e) => setResForm({ ...resForm, purpose: e.target.value })} placeholder="Customer workshop / travel loaner" /></div>
          <button type="submit" className="btn btn-primary">Request Reservation</button>
        </form>
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Scheduled Appointments ({appointments.length})</h3>
          <DataTable
            rows={appointments}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 't', label: 'Topic', render: (r) => <strong>{r.topic}</strong> },
              { key: 'm', label: 'Mode', render: (r) => r.mode.replace(/_/g, ' ') },
              { key: 'at', label: 'Scheduled', render: (r) => <span className="mono">{r.scheduled_at}</span> },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            ]}
          />
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Equipment Reservations ({reservations.length})</h3>
          <DataTable
            rows={reservations}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 'a', label: 'Asset', render: (r) => <strong>{r.asset_label || r.asset_id}</strong> },
              { key: 'd', label: 'Dates', render: (r) => <span className="mono">{r.start_date} → {r.end_date}</span> },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
              {
                key: 'act',
                label: 'Action',
                render: (r) =>
                  canManageAssets && r.status === 'pending' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void apiRequest(`/reservations/${r.ROWID}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }).then(load)}
                    >
                      Approve
                    </button>
                  ) : null,
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
};

export const SecurityGovernancePage: React.FC = () => {
  const { user } = useAuth();
  const [pam, setPam] = useState<PrivilegedAccessRequest[]>([]);
  const [certs, setCerts] = useState<AccessCertification[]>([]);
  const [secIncidents, setSecIncidents] = useState<SecurityIncident[]>([]);
  const [vulns, setVulns] = useState<VulnerabilityRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openModal, setOpenModal] = useState<'pam' | 'sec' | 'vuln' | 'cert' | null>(null);
  const [pamForm, setPamForm] = useState({ target_resource: '', privilege_scope: 'Prod Read/Diag', duration_minutes: 60, justification: '' });
  const [secForm, setSecForm] = useState({ title: '', tlp_level: 'amber' as SecurityIncident['tlp_level'], threat_category: 'Unauthorized Access', severity: 'high' as SecurityIncident['severity'], ioc_notes: '' });
  const [vulnForm, setVulnForm] = useState({ cve_id: '', title: '', cvss_score: 7.5, affected_ci_id: '', remediation_due_at: '2026-12-20' });
  const [certForm, setCertForm] = useState({ campaign_name: 'Q4 Privileged Review', target_user_id: '', entitlement_summary: 'Prod Console & Admin Roles', due_date: '2026-12-31' });

  const canRequestPam = user ? hasPermission(user.role, 'access:request') : false;
  const canApprovePam = user ? hasPermission(user.role, 'pam:approve') : false;
  const canManageSec = user ? hasPermission(user.role, 'security:manage') : false;
  const canReadAudit = user ? hasPermission(user.role, 'audit:read') : false;

  async function load() {
    if (!user) return;
    const [p, c, s, v, u] = await Promise.all([
      canRequestPam || canApprovePam || canReadAudit
        ? apiRequest<PrivilegedAccessRequest[]>('/pam/requests').catch(() => [])
        : Promise.resolve([]),
      canManageSec || hasPermission(user.role, 'access:approve') || canReadAudit
        ? apiRequest<AccessCertification[]>('/access-certifications').catch(() => [])
        : Promise.resolve([]),
      canManageSec || canReadAudit
        ? apiRequest<SecurityIncident[]>('/security-incidents').catch(() => [])
        : Promise.resolve([]),
      canManageSec || hasPermission(user.role, 'servers:manage') || hasPermission(user.role, 'network:manage') || canReadAudit
        ? apiRequest<VulnerabilityRecord[]>('/vulnerabilities').catch(() => [])
        : Promise.resolve([]),
      hasPermission(user.role, 'users:read')
        ? apiRequest<User[]>('/users').catch(() => [])
        : Promise.resolve([]),
    ]);
    setPam(p);
    setCerts(c);
    setSecIncidents(s);
    setVulns(v);
    setUsers(u);
  }
  useEffect(() => { void load(); }, [user?.ROWID]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {error && <ErrorBanner message={error} />}
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Security Operations, PAM &amp; Vulnerability Governance</h1>
          <p className="muted" style={{ margin: 0 }}>JIT privileged access, access certification, security incidents, and CVE tracking</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canRequestPam && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpenModal('pam')}>Request JIT PAM</button>
          )}
          {canManageSec && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpenModal('cert')}>New Certification</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpenModal('vuln')}>Log CVE</button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setOpenModal('sec')}>Log Security Incident</button>
            </>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard label="Active / Pending PAM" value={pam.filter((p) => ['pending_approval', 'active'].includes(p.status)).length} />
        <StatCard label="Pending Certifications" value={certs.filter((c) => c.decision === 'pending').length} />
        <StatCard label="Open Security Incidents" value={secIncidents.filter((s) => s.containment_status !== 'recovered').length} tone="danger" />
        <StatCard label="Open Vulnerabilities" value={vulns.filter((v) => v.status === 'open').length} tone="warning" />
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Privileged Access Requests (JIT)</h3>
          <DataTable
            rows={pam}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 'res', label: 'Target', render: (r) => <strong>{r.target_resource}</strong> },
              { key: 'dur', label: 'Duration', render: (r) => `${r.duration_minutes}m` },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
              {
                key: 'act',
                label: 'Actions',
                render: (r) =>
                  canApprovePam && r.status === 'pending_approval' ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          void apiRequest(`/pam/requests/${r.ROWID}/decide`, {
                            method: 'POST',
                            body: JSON.stringify({ decision: 'approved' }),
                          })
                            .then(load)
                            .catch((e) => setError(e instanceof Error ? e.message : 'Failed'))
                        }
                      >
                        Approve
                      </button>
                    </div>
                  ) : null,
              },
            ]}
          />
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Vulnerability Register (CVEs)</h3>
          <DataTable
            rows={vulns}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 'cve', label: 'CVE', render: (r) => <span className="mono">{r.cve_id}</span> },
              { key: 't', label: 'Title', render: (r) => r.title },
              { key: 'cvss', label: 'CVSS', render: (r) => <strong>{r.cvss_score}</strong> },
              { key: 'sev', label: 'Severity', render: (r) => <StatusBadge value={r.severity} /> },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            ]}
          />
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Security Incidents</h3>
          <DataTable
            rows={secIncidents}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 'c', label: 'Code', render: (r) => <span className="mono">{r.incident_code}</span> },
              { key: 't', label: 'Title', render: (r) => <strong>{r.title}</strong> },
              { key: 'tlp', label: 'TLP', render: (r) => <StatusBadge value={r.tlp_level} /> },
              { key: 'st', label: 'Containment', render: (r) => <StatusBadge value={r.containment_status} /> },
            ]}
          />
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Access Certifications</h3>
          <DataTable
            rows={certs}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 'cmp', label: 'Campaign', render: (r) => <strong>{r.campaign_name}</strong> },
              { key: 'usr', label: 'User', render: (r) => r.target_user_email || r.target_user_id },
              { key: 'dec', label: 'Decision', render: (r) => <StatusBadge value={r.decision} /> },
              {
                key: 'act',
                label: 'Review',
                render: (r) =>
                  canManageSec && r.decision === 'pending' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        void apiRequest(`/access-certifications/${r.ROWID}/decide`, {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'certified' }),
                        }).then(load)
                      }
                    >
                      Certify
                    </button>
                  ) : null,
              },
            ]}
          />
        </div>
      </div>

      <Modal open={openModal === 'pam'} title="Request Privileged JIT Access" onClose={() => setOpenModal(null)}>
        <form onSubmit={async (e) => { e.preventDefault(); await apiRequest('/pam/requests', { method: 'POST', body: JSON.stringify(pamForm) }); setOpenModal(null); await load(); }}>
          <div className="field"><label htmlFor="pm-res">Target Resource</label><input id="pm-res" className="input" required value={pamForm.target_resource} onChange={(e) => setPamForm({ ...pamForm, target_resource: e.target.value })} placeholder="prod-db-01 / AWS-Admin" /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="pm-sc">Scope</label><input id="pm-sc" className="input" required value={pamForm.privilege_scope} onChange={(e) => setPamForm({ ...pamForm, privilege_scope: e.target.value })} /></div>
            <div className="field"><label htmlFor="pm-dur">Duration (mins, max 480)</label><input id="pm-dur" type="number" max={480} min={15} className="input" value={pamForm.duration_minutes} onChange={(e) => setPamForm({ ...pamForm, duration_minutes: Number(e.target.value) })} /></div>
          </div>
          <div className="field"><label htmlFor="pm-j">Justification</label><textarea id="pm-j" className="textarea" required value={pamForm.justification} onChange={(e) => setPamForm({ ...pamForm, justification: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Submit PAM Request</button>
        </form>
      </Modal>

      <Modal open={openModal === 'sec'} title="Log Security Incident" onClose={() => setOpenModal(null)}>
        <form onSubmit={async (e) => { e.preventDefault(); await apiRequest('/security-incidents', { method: 'POST', body: JSON.stringify(secForm) }); setOpenModal(null); await load(); }}>
          <div className="field"><label htmlFor="si-t">Title</label><input id="si-t" className="input" required value={secForm.title} onChange={(e) => setSecForm({ ...secForm, title: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="si-tlp">TLP</label><select id="si-tlp" className="select" value={secForm.tlp_level} onChange={(e) => setSecForm({ ...secForm, tlp_level: e.target.value as SecurityIncident['tlp_level'] })}><option value="white">White</option><option value="green">Green</option><option value="amber">Amber</option><option value="red">Red</option></select></div>
            <div className="field"><label htmlFor="si-sev">Severity</label><select id="si-sev" className="select" value={secForm.severity} onChange={(e) => setSecForm({ ...secForm, severity: e.target.value as SecurityIncident['severity'] })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
          </div>
          <div className="field"><label htmlFor="si-ioc">IOC / Containment Notes</label><textarea id="si-ioc" className="textarea" value={secForm.ioc_notes} onChange={(e) => setSecForm({ ...secForm, ioc_notes: e.target.value })} /></div>
          <button type="submit" className="btn btn-danger">Declare Security Incident</button>
        </form>
      </Modal>

      <Modal open={openModal === 'vuln'} title="Register Vulnerability (CVE)" onClose={() => setOpenModal(null)}>
        <form onSubmit={async (e) => { e.preventDefault(); await apiRequest('/vulnerabilities', { method: 'POST', body: JSON.stringify(vulnForm) }); setOpenModal(null); await load(); }}>
          <div className="form-grid">
            <div className="field"><label htmlFor="vl-cve">CVE ID</label><input id="vl-cve" className="input" required value={vulnForm.cve_id} onChange={(e) => setVulnForm({ ...vulnForm, cve_id: e.target.value })} placeholder="CVE-2026-1234" /></div>
            <div className="field"><label htmlFor="vl-cvss">CVSS Score (0–10)</label><input id="vl-cvss" type="number" step="0.1" min={0} max={10} className="input" value={vulnForm.cvss_score} onChange={(e) => setVulnForm({ ...vulnForm, cvss_score: Number(e.target.value) })} /></div>
          </div>
          <div className="field"><label htmlFor="vl-t">Title</label><input id="vl-t" className="input" required value={vulnForm.title} onChange={(e) => setVulnForm({ ...vulnForm, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="vl-ci">Affected CI / Hostname</label><input id="vl-ci" className="input" required value={vulnForm.affected_ci_id} onChange={(e) => setVulnForm({ ...vulnForm, affected_ci_id: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Save Vulnerability</button>
        </form>
      </Modal>

      <Modal open={openModal === 'cert'} title="Launch Access Certification" onClose={() => setOpenModal(null)}>
        <form onSubmit={async (e) => { e.preventDefault(); await apiRequest('/access-certifications', { method: 'POST', body: JSON.stringify(certForm) }); setOpenModal(null); await load(); }}>
          <div className="field"><label htmlFor="ct-n">Campaign Name</label><input id="ct-n" className="input" required value={certForm.campaign_name} onChange={(e) => setCertForm({ ...certForm, campaign_name: e.target.value })} /></div>
          <div className="field">
            <label htmlFor="ct-u">Target User</label>
            <select id="ct-u" className="select" required value={certForm.target_user_id} onChange={(e) => setCertForm({ ...certForm, target_user_id: e.target.value })}>
              <option value="">Select user...</option>
              {users.map((u) => <option key={u.ROWID} value={u.ROWID}>{u.full_name} ({u.role})</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="ct-e">Entitlement Summary</label><input id="ct-e" className="input" required value={certForm.entitlement_summary} onChange={(e) => setCertForm({ ...certForm, entitlement_summary: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary">Create Certification</button>
        </form>
      </Modal>
    </div>
  );
};

export const WorkforceBudgetPage: React.FC = () => {
  const { user } = useAuth();
  const [workload, setWorkload] = useState<Array<{
    ROWID: string;
    user_id: string;
    user_name: string;
    role: string;
    skills: string[];
    active_tickets: number;
    max_concurrent_tickets: number;
    utilization_pct: number;
    overloaded: boolean;
    availability_status: string;
  }>>([]);
  const [budgets, setBudgets] = useState<Array<{
    ROWID: string;
    fiscal_year: string;
    category: string;
    allocated_amount: number;
    actual_spend: number;
    remaining_amount: number;
    utilization_pct: number;
  }>>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [openProf, setOpenProf] = useState(false);
  const [openBudget, setOpenBudget] = useState(false);
  const [profForm, setProfForm] = useState({ user_id: '', skillsText: 'Network, VPN, Firewall', max_concurrent_tickets: 10 });
  const [budgetForm, setBudgetForm] = useState({ fiscal_year: 'FY2026', category: 'hardware' as 'hardware' | 'software' | 'network' | 'service' | 'operations', allocated_amount: 50000 });

  async function load() {
    const [w, b, u] = await Promise.all([
      apiRequest<typeof workload>('/workforce/workload').catch(() => []),
      apiRequest<typeof budgets>('/budgets/summary').catch(() => []),
      apiRequest<User[]>('/users').catch(() => []),
    ]);
    setWorkload(w);
    setBudgets(b);
    setUsers(u);
  }
  useEffect(() => { void load(); }, []);

  const canWorkforce = user ? hasPermission(user.role, 'workforce:manage') : false;
  const canBudget = user ? hasPermission(user.role, 'budgets:manage') : false;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Engineer Skills, Workload &amp; IT Budgets</h1>
          <p className="muted" style={{ margin: 0 }}>Capacity-aware ticket balancing and fiscal-year IT spend governance</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {canWorkforce && <button type="button" className="btn btn-secondary" onClick={() => setOpenProf(true)}>Configure Engineer Skills</button>}
          {canBudget && <button type="button" className="btn btn-primary" onClick={() => setOpenBudget(true)}>Allocate IT Budget</button>}
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Engineer Skill &amp; Workload Matrix</h3>
          <DataTable
            rows={workload}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 'u', label: 'Engineer', render: (r) => <strong>{r.user_name}</strong> },
              { key: 'sk', label: 'Skills', render: (r) => r.skills.join(', ') },
              { key: 'load', label: 'Load', render: (r) => <span className="mono">{r.active_tickets} / {r.max_concurrent_tickets} ({r.utilization_pct}%)</span> },
              { key: 'st', label: 'Availability', render: (r) => <StatusBadge value={r.overloaded ? 'critical' : r.availability_status} /> },
            ]}
          />
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>IT Budget vs. Actual Spend</h3>
          <DataTable
            rows={budgets}
            keyField={(r) => r.ROWID}
            columns={[
              { key: 'fy', label: 'FY / Category', render: (r) => <strong>{r.fiscal_year} • {r.category}</strong> },
              { key: 'al', label: 'Allocated', render: (r) => `$${r.allocated_amount.toLocaleString()}` },
              { key: 'sp', label: 'Actual', render: (r) => `$${r.actual_spend.toLocaleString()}` },
              { key: 'ut', label: 'Util %', render: (r) => <StatusBadge value={r.utilization_pct >= 85 ? 'warning' : 'healthy'} /> },
            ]}
          />
        </div>
      </div>

      <Modal open={openProf} title="Set Engineer Skills & Capacity" onClose={() => setOpenProf(false)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          await apiRequest('/workforce/profiles', {
            method: 'POST',
            body: JSON.stringify({
              user_id: profForm.user_id,
              skills: profForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
              max_concurrent_tickets: profForm.max_concurrent_tickets,
            }),
          });
          setOpenProf(false);
          await load();
        }}>
          <div className="field">
            <label htmlFor="wf-u">Engineer</label>
            <select id="wf-u" className="select" required value={profForm.user_id} onChange={(e) => setProfForm({ ...profForm, user_id: e.target.value })}>
              <option value="">Select engineer...</option>
              {users.map((u) => <option key={u.ROWID} value={u.ROWID}>{u.full_name} ({u.role})</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="wf-s">Skills (comma-separated)</label><input id="wf-s" className="input" required value={profForm.skillsText} onChange={(e) => setProfForm({ ...profForm, skillsText: e.target.value })} /></div>
          <div className="field"><label htmlFor="wf-m">Max Concurrent Tickets</label><input id="wf-m" type="number" className="input" value={profForm.max_concurrent_tickets} onChange={(e) => setProfForm({ ...profForm, max_concurrent_tickets: Number(e.target.value) })} /></div>
          <button type="submit" className="btn btn-primary">Save Profile</button>
        </form>
      </Modal>

      <Modal open={openBudget} title="Allocate IT Budget" onClose={() => setOpenBudget(false)}>
        <form onSubmit={async (e) => { e.preventDefault(); await apiRequest('/budgets', { method: 'POST', body: JSON.stringify(budgetForm) }); setOpenBudget(false); await load(); }}>
          <div className="form-grid">
            <div className="field"><label htmlFor="bg-fy">Fiscal Year</label><input id="bg-fy" className="input" required value={budgetForm.fiscal_year} onChange={(e) => setBudgetForm({ ...budgetForm, fiscal_year: e.target.value })} /></div>
            <div className="field"><label htmlFor="bg-c">Category</label><select id="bg-c" className="select" value={budgetForm.category} onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value as typeof budgetForm.category })}><option value="hardware">Hardware</option><option value="software">Software</option><option value="network">Network</option><option value="service">Service</option><option value="operations">Operations</option></select></div>
          </div>
          <div className="field"><label htmlFor="bg-a">Allocated Amount ($)</label><input id="bg-a" type="number" className="input" required value={budgetForm.allocated_amount} onChange={(e) => setBudgetForm({ ...budgetForm, allocated_amount: Number(e.target.value) })} /></div>
          <button type="submit" className="btn btn-primary">Save Budget</button>
        </form>
      </Modal>
    </div>
  );
};
