import React, { useEffect, useState } from 'react';
import { hasPermission } from '@shared/rbac';
import type {
  Asset,
  CMDBRelationship,
  ITService,
  NetworkDevice,
  ServerRecord,
  SoftwareLicense,
  User,
} from '@shared/types';
import { DataTable } from '../../components/ui/DataTable';
import { Modal, StatCard, StatusBadge } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';

export const AssetsPage: React.FC = () => {
  const { user } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [licenses, setLicenses] = useState<Array<SoftwareLicense & {
    utilization_pct?: number;
    compliance_status?: 'compliant' | 'under_utilized' | 'over_allocated';
    reclaimable_annual_savings?: number;
  }>>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [intel, setIntel] = useState<{
    total_hardware_value: number;
    total_annual_license_spend: number;
    unused_license_seats: number;
    expiring_warranties_60d: number;
    eol_candidates_count?: number;
    estimated_replacement_budget?: number;
  } | null>(null);
  const [openAsset, setOpenAsset] = useState(false);
  const [openLicense, setOpenLicense] = useState(false);
  const [assignModal, setAssignModal] = useState<Asset | null>(null);
  const [assignUserId, setAssignUserId] = useState('');
  const [assetForm, setAssetForm] = useState({
    asset_tag: '',
    name: '',
    asset_type: 'laptop' as Asset['asset_type'],
    manufacturer: '',
    model: '',
    serial_number: '',
    purchase_cost: 1200,
    warranty_expiry: '',
  });
  const [licForm, setLicForm] = useState({
    software_name: '',
    license_type: 'per_seat' as SoftwareLicense['license_type'],
    total_seats: 25,
    used_seats: 0,
    annual_cost: 2500,
  });

  async function load() {
    const [a, l, u, i] = await Promise.all([
      apiRequest<Asset[]>('/assets'),
      apiRequest<typeof licenses>('/licenses/compliance').catch(() => apiRequest<SoftwareLicense[]>('/licenses').catch(() => [])),
      apiRequest<User[]>('/users').catch(() => []),
      apiRequest<typeof intel>('/assets/intelligence').catch(() => null),
    ]);
    setAssets(a);
    setLicenses(l);
    setUsers(u);
    setIntel(i);
  }
  useEffect(() => { void load(); }, []);

  const canManage = user ? hasPermission(user.role, 'assets:manage') : false;

  async function createAsset(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/assets', { method: 'POST', body: JSON.stringify(assetForm) });
    setOpenAsset(false);
    await load();
  }

  async function createLicense(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/licenses', { method: 'POST', body: JSON.stringify(licForm) });
    setOpenLicense(false);
    await load();
  }

  async function assignAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!assignModal || !assignUserId) return;
    await apiRequest(`/assets/${assignModal.ROWID}/assign`, {
      method: 'POST',
      body: JSON.stringify({ user_id: assignUserId }),
    });
    setAssignModal(null);
    await load();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>IT Asset, License &amp; Cost Intelligence</h1>
          <p className="muted" style={{ margin: 0 }}>Hardware lifecycle, seat utilization, warranties, and assignment audit</p>
        </div>
        {canManage && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setOpenLicense(true)}>Add License</button>
            <button type="button" className="btn btn-primary" onClick={() => setOpenAsset(true)}>Add Asset</button>
          </div>
        )}
      </div>

      {intel && (
        <div className="kpi-grid">
          <StatCard label="Hardware Value" value={`$${intel.total_hardware_value.toLocaleString()}`} />
          <StatCard label="Annual License Spend" value={`$${intel.total_annual_license_spend.toLocaleString()}`} />
          <StatCard label="Unused License Seats" value={intel.unused_license_seats} tone={intel.unused_license_seats > 0 ? 'warning' : 'success'} />
          <StatCard label="Warranties Expiring (60d)" value={intel.expiring_warranties_60d} tone={intel.expiring_warranties_60d > 0 ? 'danger' : 'success'} />
          <StatCard label="EOL Candidates (3y+)" value={intel.eol_candidates_count ?? 0} tone={(intel.eol_candidates_count ?? 0) > 0 ? 'warning' : 'success'} />
          <StatCard label="Est. Replacement Budget" value={`$${(intel.estimated_replacement_budget ?? 0).toLocaleString()}`} />
        </div>
      )}

      <DataTable
        rows={assets}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.asset_tag} ${r.name} ${r.manufacturer} ${r.serial_number}`}
        columns={[
          { key: 'tag', label: 'Tag', render: (r) => <span className="mono">{r.asset_tag}</span> },
          { key: 'name', label: 'Asset', render: (r) => <strong>{r.name}</strong> },
          { key: 'type', label: 'Type', render: (r) => r.asset_type },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          { key: 'cost', label: 'Cost', render: (r) => `$${Number(r.purchase_cost || 0).toLocaleString()}` },
          {
            key: 'act',
            label: 'Action',
            render: (r) =>
              canManage ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setAssignModal(r); }}>
                  Assign
                </button>
              ) : null,
          },
        ]}
      />

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>Software License Compliance ({licenses.length})</h3>
        {licenses.map((l) => (
          <div key={l.ROWID} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', gap: 8 }}>
            <span>
              <strong>{l.software_name}</strong> ({l.license_type.replace(/_/g, ' ')})
              {l.reclaimable_annual_savings && l.reclaimable_annual_savings > 0 ? (
                <span className="muted" style={{ fontSize: 12, marginLeft: 8 }}>Reclaimable: ${l.reclaimable_annual_savings}/yr</span>
              ) : null}
            </span>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="mono">{l.used_seats} / {l.total_seats} seats ({l.utilization_pct ?? 0}%) • ${l.annual_cost}/yr</span>
              {l.compliance_status && <StatusBadge value={l.compliance_status} />}
            </div>
          </div>
        ))}
      </div>

      <Modal open={openAsset} title="Register Hardware Asset" onClose={() => setOpenAsset(false)}>
        <form onSubmit={createAsset}>
          <div className="form-grid">
            <div className="field"><label htmlFor="as-tag">Asset Tag</label><input id="as-tag" className="input" required value={assetForm.asset_tag} onChange={(e) => setAssetForm({ ...assetForm, asset_tag: e.target.value })} placeholder="AST-1042" /></div>
            <div className="field"><label htmlFor="as-name">Device Name</label><input id="as-name" className="input" required value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} placeholder="MacBook Pro 14" /></div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="as-type">Type</label>
              <select id="as-type" className="select" value={assetForm.asset_type} onChange={(e) => setAssetForm({ ...assetForm, asset_type: e.target.value as Asset['asset_type'] })}>
                <option value="laptop">Laptop</option><option value="desktop">Desktop</option><option value="mobile">Mobile</option><option value="peripheral">Peripheral</option><option value="appliance">Appliance</option>
              </select>
            </div>
            <div className="field"><label htmlFor="as-cost">Purchase Cost ($)</label><input id="as-cost" type="number" className="input" value={assetForm.purchase_cost} onChange={(e) => setAssetForm({ ...assetForm, purchase_cost: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Save Asset</button>
        </form>
      </Modal>

      <Modal open={openLicense} title="Add Software License" onClose={() => setOpenLicense(false)}>
        <form onSubmit={createLicense}>
          <div className="field"><label htmlFor="lc-name">Software Name</label><input id="lc-name" className="input" required value={licForm.software_name} onChange={(e) => setLicForm({ ...licForm, software_name: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="lc-seats">Total Seats</label><input id="lc-seats" type="number" className="input" value={licForm.total_seats} onChange={(e) => setLicForm({ ...licForm, total_seats: Number(e.target.value) })} /></div>
            <div className="field"><label htmlFor="lc-cost">Annual Cost ($)</label><input id="lc-cost" type="number" className="input" value={licForm.annual_cost} onChange={(e) => setLicForm({ ...licForm, annual_cost: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Save License</button>
        </form>
      </Modal>

      <Modal open={Boolean(assignModal)} title={`Assign ${assignModal?.asset_tag || ''}`} onClose={() => setAssignModal(null)}>
        <form onSubmit={assignAsset}>
          <div className="field">
            <label htmlFor="as-usr">Employee</label>
            <select id="as-usr" className="select" required value={assignUserId} onChange={(e) => setAssignUserId(e.target.value)}>
              <option value="">Select user...</option>
              {users.map((u) => <option key={u.ROWID} value={u.ROWID}>{u.full_name} ({u.email})</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary">Confirm Assignment</button>
        </form>
      </Modal>
    </div>
  );
};

export const NetworkPage: React.FC = () => {
  const [devices, setDevices] = useState<NetworkDevice[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ hostname: '', device_type: 'switch' as NetworkDevice['device_type'], ip_address: '', subnet: '10.0.1.0/24', vlan: 'VLAN-10' });

  async function load() { setDevices(await apiRequest<NetworkDevice[]>('/network-devices')); }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/network-devices', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Network Devices &amp; IPAM</h1><p className="muted" style={{ margin: 0 }}>Routers, switches, firewalls, VLANs, and IP inventory</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Add Network Device</button>
      </div>
      <DataTable
        rows={devices}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.hostname} ${r.ip_address} ${r.device_type}`}
        columns={[
          { key: 'host', label: 'Hostname', render: (r) => <strong>{r.hostname}</strong> },
          { key: 'type', label: 'Type', render: (r) => r.device_type.replace(/_/g, ' ') },
          { key: 'ip', label: 'IP Address', render: (r) => <span className="mono">{r.ip_address}</span> },
          { key: 'subnet', label: 'Subnet / VLAN', render: (r) => <span className="mono">{r.subnet} {r.vlan ? `(${r.vlan})` : ''}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      <Modal open={open} title="Add Network Device" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="nw-h">Hostname</label><input id="nw-h" className="input" required value={form.hostname} onChange={(e) => setForm({ ...form, hostname: e.target.value })} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="nw-t">Type</label><select id="nw-t" className="select" value={form.device_type} onChange={(e) => setForm({ ...form, device_type: e.target.value as NetworkDevice['device_type'] })}><option value="router">Router</option><option value="switch">Switch</option><option value="firewall">Firewall</option><option value="access_point">Access Point</option><option value="vpn_gateway">VPN Gateway</option></select></div>
            <div className="field"><label htmlFor="nw-ip">IP Address</label><input id="nw-ip" className="input" required value={form.ip_address} onChange={(e) => setForm({ ...form, ip_address: e.target.value })} placeholder="10.0.1.1" /></div>
          </div>
          <div className="form-grid">
            <div className="field"><label htmlFor="nw-sub">Subnet</label><input id="nw-sub" className="input" value={form.subnet} onChange={(e) => setForm({ ...form, subnet: e.target.value })} /></div>
            <div className="field"><label htmlFor="nw-vl">VLAN</label><input id="nw-vl" className="input" value={form.vlan} onChange={(e) => setForm({ ...form, vlan: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Save Device</button>
        </form>
      </Modal>
    </div>
  );
};

export const ServersPage: React.FC = () => {
  const [servers, setServers] = useState<ServerRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ hostname: '', environment: 'production' as ServerRecord['environment'], os_name: 'Ubuntu 24.04 LTS', ip_address: '', cpu_cores: 8, memory_gb: 32, storage_gb: 500 });

  async function load() { setServers(await apiRequest<ServerRecord[]>('/servers')); }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/servers', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    await load();
  }

  return (
    <div>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>Servers &amp; Infrastructure</h1><p className="muted" style={{ margin: 0 }}>Compute inventory, environments, and operational health</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Register Server</button>
      </div>
      <DataTable
        rows={servers}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.hostname} ${r.ip_address} ${r.environment}`}
        columns={[
          { key: 'host', label: 'Hostname', render: (r) => <strong>{r.hostname}</strong> },
          { key: 'env', label: 'Environment', render: (r) => <StatusBadge value={r.environment} /> },
          { key: 'os', label: 'OS', render: (r) => r.os_name },
          { key: 'ip', label: 'IP', render: (r) => <span className="mono">{r.ip_address}</span> },
          { key: 'spec', label: 'Specs', render: (r) => `${r.cpu_cores} vCPU / ${r.memory_gb} GB / ${r.storage_gb} GB` },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      <Modal open={open} title="Register Infrastructure Server" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="form-grid">
            <div className="field"><label htmlFor="sv-h">Hostname</label><input id="sv-h" className="input" required value={form.hostname} onChange={(e) => setForm({ ...form, hostname: e.target.value })} /></div>
            <div className="field"><label htmlFor="sv-ip">IP Address</label><input id="sv-ip" className="input" required value={form.ip_address} onChange={(e) => setForm({ ...form, ip_address: e.target.value })} /></div>
          </div>
          <div className="form-grid">
            <div className="field"><label htmlFor="sv-env">Environment</label><select id="sv-env" className="select" value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value as ServerRecord['environment'] })}><option value="production">Production</option><option value="staging">Staging</option><option value="development">Development</option><option value="dr">DR</option></select></div>
            <div className="field"><label htmlFor="sv-os">Operating System</label><input id="sv-os" className="input" value={form.os_name} onChange={(e) => setForm({ ...form, os_name: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Register Server</button>
        </form>
      </Modal>
    </div>
  );
};

export const CmdbPage: React.FC = () => {
  const [rels, setRels] = useState<CMDBRelationship[]>([]);
  const [services, setServices] = useState<ITService[]>([]);
  const [servers, setServers] = useState<ServerRecord[]>([]);
  const [impact, setImpact] = useState<{ root_node_id: string; blast_radius_score: number; downstream_nodes: Array<{ id: string; label: string; type: string; depth: number; criticality: string }> } | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    source_type: 'service' as CMDBRelationship['source_type'],
    source_id: '',
    source_label: '',
    relationship_type: 'depends_on' as CMDBRelationship['relationship_type'],
    target_type: 'server' as CMDBRelationship['target_type'],
    target_id: '',
    target_label: '',
    criticality: 'high' as CMDBRelationship['criticality'],
  });

  async function load() {
    const [r, sv, sr] = await Promise.all([
      apiRequest<CMDBRelationship[]>('/cmdb/relationships'),
      apiRequest<ITService[]>('/services'),
      apiRequest<ServerRecord[]>('/servers'),
    ]);
    setRels(r);
    setServices(sv);
    setServers(sr);
  }
  useEffect(() => { void load(); }, []);

  async function runImpact(nodeId: string) {
    setImpact(await apiRequest(`/cmdb/impact/${nodeId}`));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const src = services.find((s) => s.ROWID === form.source_id);
    const tgt = servers.find((s) => s.ROWID === form.target_id);
    await apiRequest('/cmdb/relationships', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        source_label: form.source_label || src?.name || form.source_id,
        target_label: form.target_label || tgt?.hostname || form.target_id,
      }),
    });
    setOpen(false);
    await load();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card-header">
        <div><h1 style={{ margin: 0, fontSize: 22 }}>CMDB, Service Dependencies &amp; Business Impact Analysis</h1><p className="muted" style={{ margin: 0 }}>Map CI relationships and compute downstream outage blast radius</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Add Dependency Edge</button>
      </div>

      <DataTable
        rows={rels}
        keyField={(r) => r.ROWID}
        searchFields={(r) => `${r.source_label} ${r.target_label} ${r.relationship_type}`}
        columns={[
          { key: 'src', label: 'Source CI', render: (r) => <strong>{r.source_label} ({r.source_type})</strong> },
          { key: 'rel', label: 'Relationship', render: (r) => <span className="mono">{r.relationship_type}</span> },
          { key: 'tgt', label: 'Target CI', render: (r) => <strong>{r.target_label} ({r.target_type})</strong> },
          { key: 'crit', label: 'Criticality', render: (r) => <StatusBadge value={r.criticality} /> },
          {
            key: 'bia',
            label: 'Impact Check',
            render: (r) => (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void runImpact(r.target_id)}>
                Analyze Impact
              </button>
            ),
          },
        ]}
      />

      {impact && (
        <div className="card" style={{ borderColor: 'var(--brand-primary)' }}>
          <h3 className="card-title">Business Impact Analysis — Target CI <span className="mono">{impact.root_node_id}</span></h3>
          <p className="muted">Blast Radius Score: <strong>{impact.blast_radius_score}</strong> • Downstream Dependents: {impact.downstream_nodes.length}</p>
          {impact.downstream_nodes.map((n) => (
            <div key={n.id} style={{ padding: '6px 0' }}>
              Depth {n.depth}: <strong>{n.label}</strong> ({n.type}) <StatusBadge value={n.criticality} />
            </div>
          ))}
        </div>
      )}

      <Modal open={open} title="Map CMDB Relationship" onClose={() => setOpen(false)}>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="cm-src">Source Service</label>
            <select id="cm-src" className="select" required value={form.source_id} onChange={(e) => setForm({ ...form, source_id: e.target.value })}>
              <option value="">Select service...</option>
              {services.map((s) => <option key={s.ROWID} value={s.ROWID}>{s.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="cm-tgt">Target Server</label>
            <select id="cm-tgt" className="select" required value={form.target_id} onChange={(e) => setForm({ ...form, target_id: e.target.value })}>
              <option value="">Select server...</option>
              {servers.map((s) => <option key={s.ROWID} value={s.ROWID}>{s.hostname} ({s.ip_address})</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary">Save CMDB Link</button>
        </form>
      </Modal>
    </div>
  );
};
