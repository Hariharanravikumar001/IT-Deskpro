import React, { useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Layers,
  Lock,
  Network,
  Server,
  ShieldCheck,
  Ticket,
  Workflow,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const FAQS = [
  {
    q: 'How is tenant data isolated in ITDesk Pro?',
    a: 'Every organization has an isolated tenant ID enforced by backend middleware on every Catalyst Data Store query, Stratus bucket path, and audit entry.',
  },
  {
    q: 'Can our IT team start without a paid subscription?',
    a: 'Yes. The Free Starter plan includes core ticketing, incident/SLA tracking, asset inventory, knowledge base, and employee self-service.',
  },
  {
    q: 'How does ITDesk Pro handle AI-assisted support safely?',
    a: 'AI-assisted triage suggests categories, priorities, duplicate tickets, and troubleshooting drafts, but always requires authorized human approval before critical updates.',
  },
  {
    q: 'Which Zoho services integrate with ITDesk Pro?',
    a: 'Zoho Catalyst powers the core backend, Data Store, and Stratus storage. Modular adapters support Zoho Cliq, Assist, Desk, Directory, CRM, Analytics, WorkDrive, and SalesIQ when authorized.',
  },
];

export const LandingPage: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);

  return (
    <div id="home">
      {/* Navigation */}
      <header className="landing-nav">
        <div
          className="container"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px', gap: 16, flexWrap: 'wrap' }}
        >
          <a href="#home" style={{ fontWeight: 800, fontSize: 18, color: 'var(--text-primary)', textDecoration: 'none' }}>
            ITDesk <span style={{ color: 'var(--brand-primary)' }}>Pro</span>
          </a>
          <nav style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13, fontWeight: 500 }} aria-label="Public navigation">
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#solutions">Solutions</a>
            <a href="#it-services">IT Services</a>
            <a href="#integrations">Integrations</a>
            <a href="#resources">Resources</a>
            <a href="#about-us">About Us</a>
            <a href="#contact">Contact</a>
          </nav>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/login" className="btn btn-secondary btn-sm">
              Sign In
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Hero Section */}
      <section className="section" style={{ paddingTop: 72, paddingBottom: 64 }}>
        <div className="container two-col" style={{ alignItems: 'center' }}>
          <div>
            <span className="badge badge-info" style={{ marginBottom: 12 }}>
              Built on Zoho Catalyst Serverless + Data Store + Stratus
            </span>
            <h1 style={{ fontSize: 40, lineHeight: 1.15, margin: '0 0 16px' }}>
              Enterprise IT Service Management &amp; Infrastructure Support, Unified.
            </h1>
            <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginBottom: 24 }}>
              ITDesk Pro gives IT managers, service desk engineers, infrastructure teams, and employees one
              multi-tenant ITSM command center covering tickets, incidents, SLAs, CMDB, asset lifecycle,
              changes, and compliance.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/register" className="btn btn-primary">
                Get Started Free
              </Link>
              <Link to="/login" className="btn btn-secondary">
                Sign In to Workspace
              </Link>
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>Platform Architecture Highlights</div>
            <div className="kpi-grid" style={{ marginBottom: 0 }}>
              <div className="card" style={{ padding: 14, background: 'var(--bg-subtle)' }}>
                <div className="muted">RBAC Governance</div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>17 Roles</div>
              </div>
              <div className="card" style={{ padding: 14, background: 'var(--bg-subtle)' }}>
                <div className="muted">ITIL Modules</div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>25 Modules</div>
              </div>
              <div className="card" style={{ padding: 14, background: 'var(--bg-subtle)' }}>
                <div className="muted">Tenant Isolation</div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>Enforced</div>
              </div>
              <div className="card" style={{ padding: 14, background: 'var(--bg-subtle)' }}>
                <div className="muted">Backend Engine</div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>Catalyst</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Product Overview */}
      <section className="section section-alt" id="features">
        <div className="container">
          <h2 style={{ marginTop: 0 }}>Product Overview</h2>
          <p className="muted" style={{ maxWidth: 740, marginBottom: 24 }}>
            Designed for organizations outgrowing fragmented spreadsheets and disconnected inbox queues, ITDesk Pro
            aligns service desk intake with infrastructure visibility, CMDB dependency mapping, and executive SLA governance.
          </p>
          <div className="kpi-grid">
            <div className="card">
              <Ticket size={22} color="var(--brand-primary)" />
              <h4>Centralized Service Desk</h4>
              <p className="muted">Omni-category intake, duplicate detection, SLA timers, and Stratus file attachments.</p>
            </div>
            <div className="card">
              <Layers size={22} color="var(--brand-primary)" />
              <h4>CMDB &amp; Impact Mapping</h4>
              <p className="muted">Map servers, network gear, licenses, and services to assess change blast radius.</p>
            </div>
            <div className="card">
              <ShieldCheck size={22} color="var(--brand-primary)" />
              <h4>Audit &amp; Compliance Ready</h4>
              <p className="muted">Immutable audit trails, multi-level CAB approvals, and exportable compliance reports.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. IT Challenges and Solutions */}
      <section className="section" id="solutions">
        <div className="container">
          <h2 style={{ marginTop: 0 }}>IT Challenges &amp; Practical Solutions</h2>
          <div className="two-col">
            <div className="card">
              <h4>Fragmented Support &amp; Missed SLAs</h4>
              <p className="muted">
                <strong>Solution:</strong> Automated priority SLA deadlines, business-hour policies, and Catalyst Cron
                breach escalations keep every team accountable.
              </p>
            </div>
            <div className="card">
              <h4>Blind Infrastructure Changes</h4>
              <p className="muted">
                <strong>Solution:</strong> Required risk assessment, rollback plans, CAB approvals, and CMDB dependency
                checks reduce production outage risk.
              </p>
            </div>
            <div className="card">
              <h4>Uncontrolled Shadow Assets &amp; Licenses</h4>
              <p className="muted">
                <strong>Solution:</strong> Full hardware lifecycle tracking, license seat utilization, warranty alerts,
                and procurement workflows.
              </p>
            </div>
            <div className="card">
              <h4>Manual Onboarding &amp; Offboarding</h4>
              <p className="muted">
                <strong>Solution:</strong> Structured HR-to-IT provisioning and access revocation checklists eliminate
                lingering permissions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Key Feature Highlights & 5. How ITDesk Pro Works */}
      <section className="section section-alt" id="it-services">
        <div className="container">
          <h2 style={{ marginTop: 0 }}>Key Feature Highlights &amp; Operational Workflow</h2>
          <div className="kpi-grid" style={{ marginBottom: 28 }}>
            <div className="card"><strong>Incident &amp; Major Incident</strong><p className="muted">Impact/urgency scoring and commander bridge coordination.</p></div>
            <div className="card"><strong>Problem &amp; Known Errors</strong><p className="muted">Root cause analysis linked directly to recurring incidents.</p></div>
            <div className="card"><strong>Network &amp; Server Ops</strong><p className="muted">IPAM, VLANs, server specs, and preventive maintenance.</p></div>
            <div className="card"><strong>Vendors &amp; Procurement</strong><p className="muted">Contract expiry monitoring, vendor SLAs, and PR approvals.</p></div>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>How ITDesk Pro Works</h3>
            <div className="form-grid">
              <div><strong>1. Employee Intake</strong><p className="muted">Employees submit tickets or service catalog requests from the self-service portal.</p></div>
              <div><strong>2. AI &amp; Rule Triage</strong><p className="muted">Automation rules and AI triage classify, check duplicates, and attach SLA clocks.</p></div>
              <div><strong>3. Specialist Resolution</strong><p className="muted">L1–L3, Network, System, or Security engineers resolve with CMDB &amp; KB guidance.</p></div>
              <div><strong>4. Audit &amp; Analytics</strong><p className="muted">Every state change is logged for compliance and rolled into real-time operational KPIs.</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* 6, 7, 8: Role Dashboard Previews */}
      <section className="section">
        <div className="container">
          <h2 style={{ marginTop: 0 }}>Purpose-Built Experiences for Every Role</h2>
          <div className="kpi-grid">
            <div className="card">
              <span className="badge badge-info">6. Employee Self-Service Preview</span>
              <h4 style={{ marginBottom: 6 }}>Fast Intake &amp; Transparency</h4>
              <p className="muted">Request laptops, software, or access; search troubleshooting KB articles; grant remote support consent; rate closed tickets.</p>
            </div>
            <div className="card">
              <span className="badge badge-warning">7. IT Engineer Dashboard Preview</span>
              <h4 style={{ marginBottom: 6 }}>Triage, CMDB &amp; Diagnostics</h4>
              <p className="muted">Prioritized queue sorted by SLA breach proximity, internal engineering notes, problem linking, and AI-drafted resolution guidance.</p>
            </div>
            <div className="card">
              <span className="badge badge-success">8. IT Manager Dashboard Preview</span>
              <h4 style={{ marginBottom: 6 }}>SLAs, CAB &amp; Asset Intelligence</h4>
              <p className="muted">Live SLA compliance rate, major incident command center, pending change/procurement approvals, and license cost optimization.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 9, 10, 11, 12: Integrations, Automation, AI, Security */}
      <section className="section section-alt" id="integrations">
        <div className="container two-col">
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Network size={20} color="var(--brand-primary)" />
              <h3 style={{ margin: 0 }}>9. Zoho Ecosystem Integrations</h3>
            </div>
            <p className="muted">
              Powered natively by Zoho Catalyst (Functions, Data Store, Stratus, Crons, API Gateway), with modular
              adapters for Zoho Cliq, Zoho Assist, Zoho Desk, Zoho Directory, Zoho CRM, Analytics, WorkDrive, and SalesIQ
              when authorized in your organization.
            </p>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Workflow size={20} color="var(--brand-primary)" />
              <h3 style={{ margin: 0 }}>10. Workflow Automation Builder</h3>
            </div>
            <p className="muted">
              Configure event-driven rules on ticket creation, updates, or SLA breaches to auto-escalate priorities,
              route queues, and trigger notification alerts without brittle scripts.
            </p>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Bot size={20} color="var(--brand-primary)" />
              <h3 style={{ margin: 0 }}>11. AI-Assisted Support (Human-Reviewed)</h3>
            </div>
            <p className="muted">
              Suggests categories, priorities, matching KB articles, and duplicate incidents while enforcing human
              verification before any critical action executes.
            </p>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Lock size={20} color="var(--brand-primary)" />
              <h3 style={{ margin: 0 }}>12. Enterprise Security &amp; Compliance</h3>
            </div>
            <p className="muted">
              Server-enforced 17-role RBAC, strict multi-tenant org isolation, scrypt password hashing, HMAC session
              tokens, MFA support, rate limiting, and immutable CSV-exportable audit logs.
            </p>
          </div>
        </div>
      </section>

      {/* 13. Pricing Plans */}
      <section className="section" id="resources">
        <div className="container">
          <h2 style={{ marginTop: 0 }}>13. Flexible Subscription Plans</h2>
          <p className="muted" style={{ marginBottom: 24 }}>
            Start immediately on Free Starter with full core ITSM workflows. Upgrade only when your organization scales.
          </p>
          <div className="kpi-grid">
            <div className="card">
              <h3>Free Starter</h3>
              <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>$0 <span className="muted">/ org</span></div>
              <ul style={{ paddingLeft: 18, color: 'var(--text-secondary)' }}>
                <li>Core Ticketing &amp; Employee Portal</li>
                <li>SLA Tracking &amp; Knowledge Base</li>
                <li>Asset &amp; License Inventory</li>
                <li>17-Role RBAC &amp; Audit Logs</li>
              </ul>
            </div>
            <div className="card" style={{ borderColor: 'var(--brand-primary)' }}>
              <h3>Growth</h3>
              <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Future Plan</div>
              <ul style={{ paddingLeft: 18, color: 'var(--text-secondary)' }}>
                <li>Custom Workflow Automation</li>
                <li>CMDB &amp; Business Impact Analysis</li>
                <li>Procurement &amp; Vendor SLAs</li>
                <li>Zoho Cliq &amp; Assist Adapters</li>
              </ul>
            </div>
            <div className="card">
              <h3>Enterprise</h3>
              <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Custom</div>
              <ul style={{ paddingLeft: 18, color: 'var(--text-secondary)' }}>
                <li>SSO / SAML &amp; Directory Sync</li>
                <li>Dedicated Catalyst Environment</li>
                <li>Compliance &amp; Executive BI</li>
                <li>24/7 Major Incident Command</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 14. FAQ + About Us + Contact */}
      <section className="section section-alt" id="about-us">
        <div className="container two-col">
          <div>
            <h2 style={{ marginTop: 0 }}>14. Frequently Asked Questions</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {FAQS.map((item, idx) => (
                <div className="card" key={item.q} style={{ padding: 14 }}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    style={{
                      width: '100%',
                      background: 'none',
                      border: 'none',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span>{item.q}</span>
                    {openFaq === idx ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {openFaq === idx && <p className="muted" style={{ marginBottom: 0, marginTop: 8 }}>{item.a}</p>}
                </div>
              ))}
            </div>
          </div>

          <div id="contact" className="card">
            <h2 style={{ marginTop: 0 }}>About Us &amp; Enterprise Contact</h2>
            <p className="muted">
              ITDesk Pro is engineered for reliability-focused IT departments running on Zoho Catalyst. Reach out for
              enterprise onboarding or deployment guidance.
            </p>
            {contactSent ? (
              <div className="badge badge-success" style={{ padding: '10px 14px' }}>
                <CheckCircle2 size={16} style={{ marginRight: 6 }} /> Inquiry recorded. Sign up anytime to launch your tenant.
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSent(true);
                }}
              >
                <div className="field">
                  <label htmlFor="c-name">Full Name</label>
                  <input id="c-name" className="input" required placeholder="Alex Morgan" />
                </div>
                <div className="field">
                  <label htmlFor="c-email">Work Email</label>
                  <input id="c-email" type="email" className="input" required placeholder="alex@company.com" />
                </div>
                <div className="field">
                  <label htmlFor="c-msg">Inquiry</label>
                  <textarea id="c-msg" className="textarea" rows={3} required placeholder="Tell us about your IT team size..." />
                </div>
                <button type="submit" className="btn btn-primary">Send Message</button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 15. Final CTA */}
      <section className="section" style={{ textAlign: 'center' }}>
        <div className="container">
          <Database size={28} color="var(--brand-primary)" />
          <h2 style={{ margin: '10px 0 8px' }}>Launch Your Organization’s ITDesk Pro Workspace Today</h2>
          <p className="muted" style={{ maxWidth: 600, margin: '0 auto 20px' }}>
            Create your isolated tenant in seconds, invite engineers and employees, and manage your entire IT lifecycle from Zoho Catalyst.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <Link to="/register" className="btn btn-primary">Create Organization Workspace</Link>
            <Link to="/login" className="btn btn-secondary">Sign In</Link>
          </div>
        </div>
      </section>

      {/* 16. Footer */}
      <footer style={{ background: 'var(--bg-sidebar)', color: '#cbd5e1', padding: '32px 0' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={16} /> ITDesk Pro
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
              Enterprise IT Service Management &amp; Infrastructure Support Platform on Zoho Catalyst
            </div>
          </div>
          <div style={{ display: 'flex', gap: 20, fontSize: 13 }}>
            <a href="#features" style={{ color: '#cbd5e1' }}>Features</a>
            <a href="#integrations" style={{ color: '#cbd5e1' }}>Integrations</a>
            <Link to="/login" style={{ color: '#cbd5e1' }}>Sign In</Link>
            <Link to="/register" style={{ color: '#cbd5e1' }}>Get Started</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
