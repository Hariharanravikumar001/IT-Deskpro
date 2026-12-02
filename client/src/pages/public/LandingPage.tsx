import React, { useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  KeyRound,
  Layers,
  Lock,
  Menu,
  Network,
  Server,
  ShieldCheck,
  Sparkles,
  Ticket,
  Workflow,
  X,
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
  {
    q: 'How do Google Login and Password Recovery work?',
    a: 'Google Sign-In automatically logs in existing verified accounts or redirects new Gmail users directly to workspace registration. Forgot Password verifies your email against Catalyst Data Store, sends a 6-digit OTP, and unlocks password reset only after OTP verification.',
  },
];

const V2_PILLARS = [
  {
    pillar: 'Infrastructure Management',
    items: 'Endpoint Management Center, Patch Management, Configuration Drift Detection, Backup & DR Center, Capacity Planning',
  },
  {
    pillar: 'Advanced Service Desk',
    items: 'Omnichannel Intake, Ticket Merge & Split, Intelligent Routing, Major Incident Comms Portal, Automated Fulfillment',
  },
  {
    pillar: 'Security & Identity',
    items: 'Identity Lifecycle (JML), MFA Enrollment Tracking, Policy Acknowledgement, Device Compliance, Security Exceptions',
  },
  {
    pillar: 'Business Operations',
    items: 'IT Project Management, Budget Forecasting, Vendor SLA Monitoring, Service Availability Reporting, Knowledge Certification',
  },
  {
    pillar: 'Employee Experience',
    items: 'Employee IT Timeline, Smart Recommendations, Structured Surveys, Mobile Tech Workspace, Service Status Subscriptions',
  },
  {
    pillar: 'Differentiating Intelligence',
    items: 'IT Troubleshooting Lab, Knowledge Graph, Service Simulator (Simulated), Resolution Quality Scoring, Digital Twin',
  },
];

export const LandingPage: React.FC = () => {
  const [navOpen, setNavOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);

  function jumpTo(e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) {
    e.preventDefault();
    setNavOpen(false);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div id="home">
      {/* Responsive Bootstrap 5 Navigation Bar */}
      <header className="landing-nav sticky-top bg-white border-bottom shadow-sm">
        <nav className="navbar navbar-expand-lg navbar-light bg-white py-2" aria-label="Public navigation">
          <div className="container">
            <a
              className="navbar-brand fw-bold d-flex align-items-center gap-2"
              href="#home"
              onClick={(e) => jumpTo(e, 'home')}
              style={{ color: 'var(--text-primary)' }}
            >
              <ShieldCheck size={20} color="var(--brand-primary)" />
              <span>
                ITDesk <span style={{ color: 'var(--brand-primary)' }}>Pro</span>
              </span>
            </a>

            <button
              className="navbar-toggler"
              type="button"
              aria-controls="publicNavbar"
              aria-expanded={navOpen}
              aria-label="Toggle navigation"
              onClick={() => setNavOpen((prev) => !prev)}
            >
              {navOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <div className={`collapse navbar-collapse ${navOpen ? 'show' : ''}`} id="publicNavbar">
              <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-lg-1" style={{ fontSize: 13, fontWeight: 500 }}>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#home" onClick={(e) => jumpTo(e, 'home')}>Home</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#features" onClick={(e) => jumpTo(e, 'features')}>Features</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#solutions" onClick={(e) => jumpTo(e, 'solutions')}>Solutions</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#it-services" onClick={(e) => jumpTo(e, 'it-services')}>IT Services</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#integrations" onClick={(e) => jumpTo(e, 'integrations')}>Integrations</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#v2-roadmap" onClick={(e) => jumpTo(e, 'v2-roadmap')}>Enterprise V2</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#resources" onClick={(e) => jumpTo(e, 'resources')}>Pricing</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#about-us" onClick={(e) => jumpTo(e, 'about-us')}>FAQ</a></li>
                <li className="nav-item"><a className="nav-link text-nowrap" href="#contact" onClick={(e) => jumpTo(e, 'contact')}>Contact</a></li>
              </ul>
              <div className="d-flex flex-wrap flex-lg-nowrap align-items-center gap-2 mt-2 mt-lg-0 flex-shrink-0">
                <Link to="/accept-invite" className="btn btn-secondary btn-sm text-nowrap">Accept Invite</Link>
                <Link to="/login" className="btn btn-secondary btn-sm text-nowrap">Sign In</Link>
                <Link to="/register" className="btn btn-primary btn-sm text-nowrap">Get Started</Link>
              </div>
            </div>
          </div>
        </nav>
      </header>

      {/* 1. Hero Section */}
      <section className="section py-5">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-12 col-lg-7">
              <span className="badge badge-info mb-3">
                Built on Zoho Catalyst Serverless + Data Store + Stratus
              </span>
              <h1 className="fw-bold mb-3" style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.65rem)', lineHeight: 1.15 }}>
                Enterprise IT Service Management &amp; Infrastructure Support, Unified.
              </h1>
              <p className="mb-4" style={{ fontSize: 16, color: 'var(--text-secondary)' }}>
                ITDesk Pro gives IT managers, service desk engineers, security administrators, and employees one
                multi-tenant ITSM command center covering tickets, incidents, predictive SLAs, CMDB blast radius,
                PAM governance, asset intelligence, and 6-language employee self-service.
              </p>
              <div className="d-flex flex-wrap gap-2 mb-3">
                <Link to="/register" className="btn btn-primary">Get Started Free</Link>
                <Link to="/login" className="btn btn-secondary">Sign In / Google Workspace</Link>
                <Link to="/forgot-password" className="btn btn-secondary">6-Digit OTP Recovery</Link>
              </div>
              <div className="d-flex flex-wrap gap-3 muted" style={{ fontSize: 12 }}>
                <span>✓ 17-Role RBAC &amp; Tenant Isolation</span>
                <span>✓ Human-Reviewed AI Assistants</span>
                <span>✓ Real Catalyst Data Store Persistence</span>
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <div className="card p-4">
                <div className="fw-semibold mb-3 d-flex align-items-center gap-2">
                  <Activity size={18} color="var(--brand-primary)" />
                  <span>Platform Architecture Highlights</span>
                </div>
                <div className="row g-3">
                  <div className="col-6">
                    <div className="card p-3 h-100" style={{ background: 'var(--bg-subtle)' }}>
                      <div className="muted">RBAC Governance</div>
                      <div className="fs-4 fw-bold">17 Roles</div>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="card p-3 h-100" style={{ background: 'var(--bg-subtle)' }}>
                      <div className="muted">Live Modules</div>
                      <div className="fs-4 fw-bold">53 Active</div>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="card p-3 h-100" style={{ background: 'var(--bg-subtle)' }}>
                      <div className="muted">Data Tables</div>
                      <div className="fs-4 fw-bold">49 Tables</div>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="card p-3 h-100" style={{ background: 'var(--bg-subtle)' }}>
                      <div className="muted">Backend Engine</div>
                      <div className="fs-4 fw-bold">Catalyst</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Product Overview */}
      <section className="section section-alt py-5" id="features">
        <div className="container">
          <h2 className="mt-0">Product Overview</h2>
          <p className="muted mb-4" style={{ maxWidth: 760 }}>
            Designed for organizations outgrowing fragmented spreadsheets and disconnected inbox queues, ITDesk Pro
            aligns service desk intake with infrastructure visibility, CMDB dependency mapping, security governance,
            and executive SLA scorecards.
          </p>
          <div className="row g-3">
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <Ticket size={22} color="var(--brand-primary)" />
                <h4 className="mt-2">Centralized Service Desk</h4>
                <p className="muted mb-0">AI triage &amp; duplicate detection, SLA breach prediction, KB draft generation, and Stratus file attachments.</p>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <Layers size={22} color="var(--brand-primary)" />
                <h4 className="mt-2">CMDB &amp; Ops Command</h4>
                <p className="muted mb-0">Map servers, network gear, licenses, and services to assess change blast radius and auto-correlate monitoring events.</p>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <ShieldCheck size={22} color="var(--brand-primary)" />
                <h4 className="mt-2">PAM, Security &amp; Audit</h4>
                <p className="muted mb-0">JIT privileged access without self-approval, CVEs, access certifications, SOC2/ISO27001 evidence, and CSV audit trails.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. IT Challenges and Solutions */}
      <section className="section py-5" id="solutions">
        <div className="container">
          <h2 className="mt-0 mb-4">IT Challenges &amp; Practical Solutions</h2>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <h4>Fragmented Support &amp; Missed SLAs</h4>
                <p className="muted mb-0">
                  <strong>Solution:</strong> Automated priority SLA deadlines, predictive breach watchlists (&gt;=75% elapsed), and Catalyst Cron
                  escalations keep every queue accountable.
                </p>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <h4>Blind Infrastructure Changes</h4>
                <p className="muted mb-0">
                  <strong>Solution:</strong> Required risk assessment, rollback plans, CAB approvals, and CMDB downstream blast radius checks
                  reduce production outage risk.
                </p>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <h4>Uncontrolled Assets, Licenses &amp; Budgets</h4>
                <p className="muted mb-0">
                  <strong>Solution:</strong> Hardware lifecycle EOL forecasting, over/under-allocated license compliance checks, equipment loaner conflict
                  detection, and IT budget variance tracking.
                </p>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <h4>Manual Onboarding, Offboarding &amp; PAM Risks</h4>
                <p className="muted mb-0">
                  <strong>Solution:</strong> Interactive HR-to-IT checklists, JIT privileged access approvals, and peer access certification campaigns eliminate
                  lingering standing permissions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 & 5. Key Feature Highlights & Operational Workflow */}
      <section className="section section-alt py-5" id="it-services">
        <div className="container">
          <h2 className="mt-0 mb-4">Key Feature Highlights &amp; Operational Workflow</h2>
          <div className="row g-3 mb-4">
            <div className="col-12 col-sm-6 col-lg-3"><div className="card h-100"><strong>Incident &amp; Correlation</strong><p className="muted mb-0 mt-1">Impact/urgency scoring, commander bridge, and automatic cluster correlation.</p></div></div>
            <div className="col-12 col-sm-6 col-lg-3"><div className="card h-100"><strong>Problem, KEDB &amp; AI RCA</strong><p className="muted mb-0 mt-1">Root cause drafts linked to recent changes and known error workarounds.</p></div></div>
            <div className="col-12 col-sm-6 col-lg-3"><div className="card h-100"><strong>Walk-Up &amp; Equipment Loaners</strong><p className="muted mb-0 mt-1">Book in-person/remote IT sessions and reserve loaners with conflict protection.</p></div></div>
            <div className="col-12 col-sm-6 col-lg-3"><div className="card h-100"><strong>Workforce &amp; Scorecards</strong><p className="muted mb-0 mt-1">Engineer skill/workload routing, EXS metrics, and service health grades.</p></div></div>
          </div>
          <div className="card">
            <h3 className="mt-0 mb-3">How ITDesk Pro Works</h3>
            <div className="row g-3">
              <div className="col-12 col-sm-6 col-lg-3"><strong>1. Multilingual Intake</strong><p className="muted mb-0">Employees use 6 languages, Conversational Virtual Assistant, or Catalog templates.</p></div>
              <div className="col-12 col-sm-6 col-lg-3"><strong>2. AI &amp; Event Triage</strong><p className="muted mb-0">Monitoring alerts and AI triage classify, correlate, and attach SLA clocks.</p></div>
              <div className="col-12 col-sm-6 col-lg-3"><strong>3. Human-Approved Execution</strong><p className="muted mb-0">Engineers use Copilot diagnostics and explicitly authorized Runbooks.</p></div>
              <div className="col-12 col-sm-6 col-lg-3"><strong>4. Audit, EXS &amp; Governance</strong><p className="muted mb-0">Immutable audit evidence, CSAT feedback, and Catalyst Data Store analytics.</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* 6, 7, 8: Role Dashboard Previews */}
      <section className="section py-5">
        <div className="container">
          <h2 className="mt-0 mb-4">Purpose-Built Experiences for Every Role</h2>
          <div className="row g-3">
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <span className="badge badge-info mb-2">6. Employee Self-Service Preview</span>
                <h4 className="mb-2">Fast Intake &amp; Transparency</h4>
                <p className="muted mb-0">Conversational Virtual Assistant, multilingual portal, service catalog requests, remote support consent, appointments, and CSAT ratings.</p>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <span className="badge badge-warning mb-2">7. IT Engineer Dashboard Preview</span>
                <h4 className="mb-2">Triage, CMDB &amp; AI Copilot</h4>
                <p className="muted mb-0">SLA-sorted queue, internal notes, AI Troubleshooting Copilot, AI RCA assistant, one-click Draft KB generation, and authorized runbooks.</p>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <span className="badge badge-success mb-2">8. IT Manager Dashboard Preview</span>
                <h4 className="mb-2">Command Center, PAM &amp; Budgets</h4>
                <p className="muted mb-0">Predictive SLA watchlists, monitoring event stream, CAB blast radius, license savings, engineer utilization, and A–D service scorecards.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9, 10, 11, 12: Integrations, Automation, AI, Security */}
      <section className="section section-alt py-5" id="integrations">
        <div className="container">
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <Network size={20} color="var(--brand-primary)" />
                  <h3 className="m-0 fs-5">9. Zoho Ecosystem Integrations</h3>
                </div>
                <p className="muted mb-0">
                  Powered natively by Zoho Catalyst (Functions, Data Store, Stratus, Mail, Crons), with modular
                  adapters for Zoho Cliq, Zoho Assist, Zoho Desk, Zoho Directory, Zoho CRM, Analytics, WorkDrive, and SalesIQ
                  reporting real connection status without fabricated metrics.
                </p>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <Workflow size={20} color="var(--brand-primary)" />
                  <h3 className="m-0 fs-5">10. Workflow Automation &amp; Runbooks</h3>
                </div>
                <p className="muted mb-0">
                  Configure event-driven triage rules alongside human-authorized operational Runbooks that enforce
                  approver/security signoff and immutable execution logs.
                </p>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <Bot size={20} color="var(--brand-primary)" />
                  <h3 className="m-0 fs-5">11. AI-Assisted Support (Human-Reviewed)</h3>
                </div>
                <p className="muted mb-0">
                  Suggests triage categories, duplicate incidents, RCA candidates, diagnostic Copilot steps, and KB drafts—always
                  requiring human review before publishing or modifying production state.
                </p>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <Lock size={20} color="var(--brand-primary)" />
                  <h3 className="m-0 fs-5">12. Enterprise Security &amp; Zero-Trust RBAC</h3>
                </div>
                <p className="muted mb-0">
                  Server-enforced 17-role RBAC, tenant-isolated Data Store access, Google Sign-In routing, 6-digit Email OTP
                  password recovery, MFA support, PAM separation of duties, and CSV audit exports.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Enterprise V2 Roadmap Section */}
      <section className="section py-5" id="v2-roadmap">
        <div className="container">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <span className="badge badge-warning mb-2"><Sparkles size={12} className="me-1" /> PRD V2 Roadmap (Planned Expansion)</span>
              <h2 className="m-0">Enterprise Capability Expansion V2 (30 Planned Modules)</h2>
            </div>
            <span className="muted">Defined in Enterprise PRD V2 (implemented incrementally in Waves 1–4)</span>
          </div>
          <div className="row g-3">
            {V2_PILLARS.map((p) => (
              <div key={p.pillar} className="col-12 col-md-6 col-lg-4">
                <div className="card h-100">
                  <h4 className="fs-6 fw-bold mb-2">{p.pillar}</h4>
                  <p className="muted mb-0" style={{ fontSize: 13 }}>{p.items}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 13. Pricing Plans */}
      <section className="section section-alt py-5" id="resources">
        <div className="container">
          <h2 className="mt-0">13. Flexible Subscription Plans</h2>
          <p className="muted mb-4">
            Start immediately on Free Starter with full core ITSM workflows. Upgrade only when your organization scales.
          </p>
          <div className="row g-3">
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <h3>Free Starter</h3>
                <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>$0 <span className="muted">/ org</span></div>
                <ul className="ps-3" style={{ color: 'var(--text-secondary)' }}>
                  <li>Core Ticketing &amp; Multilingual Portal</li>
                  <li>SLA Tracking &amp; Knowledge Base</li>
                  <li>Asset &amp; License Inventory</li>
                  <li>17-Role RBAC &amp; Audit Logs</li>
                </ul>
                <Link to="/register" className="btn btn-primary btn-sm mt-auto">Start Free Workspace</Link>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card h-100" style={{ borderColor: 'var(--brand-primary)' }}>
                <h3>Growth</h3>
                <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Future Plan</div>
                <ul className="ps-3" style={{ color: 'var(--text-secondary)' }}>
                  <li>Automated Runbooks &amp; Event Intake</li>
                  <li>CMDB &amp; Change Blast Radius</li>
                  <li>Budgets, Vendors &amp; Procurement</li>
                  <li>Zoho Cliq &amp; Assist Adapters</li>
                </ul>
                <Link to="/register" className="btn btn-secondary btn-sm mt-auto">Launch Free Trial</Link>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card h-100">
                <h3>Enterprise</h3>
                <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Custom</div>
                <ul className="ps-3" style={{ color: 'var(--text-secondary)' }}>
                  <li>Google / Directory SSO &amp; PAM JIT</li>
                  <li>Dedicated Catalyst Environment</li>
                  <li>SOC2 / ISO27001 Evidence Governance</li>
                  <li>24/7 Major Incident Command</li>
                </ul>
                <a href="#contact" onClick={(e) => jumpTo(e, 'contact')} className="btn btn-secondary btn-sm mt-auto">Contact Sales</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 14. FAQ + About Us + Contact */}
      <section className="section py-5" id="about-us">
        <div className="container">
          <div className="row g-4">
            <div className="col-12 col-lg-6">
              <h2 className="mt-0 mb-3">14. Frequently Asked Questions</h2>
              <div className="d-flex flex-column gap-2">
                {FAQS.map((item, idx) => (
                  <div className="card p-3" key={item.q}>
                    <button
                      type="button"
                      aria-expanded={openFaq === idx}
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className="w-100 bg-transparent border-0 d-flex justify-content-between align-items-center fw-semibold text-start p-0"
                    >
                      <span>{item.q}</span>
                      {openFaq === idx ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    {openFaq === idx && <p className="muted mb-0 mt-2">{item.a}</p>}
                  </div>
                ))}
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div id="contact" className="card h-100">
                <h2 className="mt-0">About Us &amp; Enterprise Contact</h2>
                <p className="muted">
                  ITDesk Pro is engineered for reliability-focused IT departments running on Zoho Catalyst. Reach out for
                  enterprise onboarding, Zoho integrations, or architecture guidance.
                </p>
                {contactSent ? (
                  <div className="badge badge-success p-3">
                    <CheckCircle2 size={16} className="me-2" /> Inquiry recorded. Sign up anytime to launch your tenant.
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
          </div>
        </div>
      </section>

      {/* 15. Final CTA */}
      <section className="section section-alt py-5 text-center">
        <div className="container">
          <Database size={28} color="var(--brand-primary)" />
          <h2 className="my-2">Launch Your Organization’s ITDesk Pro Workspace Today</h2>
          <p className="muted mx-auto mb-4" style={{ maxWidth: 620 }}>
            Create your isolated tenant in seconds, sign in with email or Google, and manage your entire IT lifecycle from Zoho Catalyst.
          </p>
          <div className="d-flex justify-content-center flex-wrap gap-2">
            <Link to="/register" className="btn btn-primary">Create Organization Workspace</Link>
            <Link to="/login" className="btn btn-secondary">Sign In</Link>
            <Link to="/forgot-password" className="btn btn-secondary"><KeyRound size={14} /> Reset Password via OTP</Link>
          </div>
        </div>
      </section>

      {/* 16. Multi-Column Responsive Footer */}
      <footer style={{ background: 'var(--bg-sidebar)', color: '#cbd5e1', padding: '40px 0' }}>
        <div className="container">
          <div className="row g-4">
            <div className="col-12 col-md-5">
              <div className="fw-bold text-white d-flex align-items-center gap-2 mb-2">
                <Server size={16} /> ITDesk Pro
              </div>
              <p className="mb-2" style={{ fontSize: 13, color: '#94a3b8' }}>
                Enterprise IT Service Management &amp; Infrastructure Support Platform on Zoho Catalyst Serverless, Data Store &amp; Stratus.
              </p>
              <div className="d-flex align-items-center gap-2" style={{ fontSize: 12, color: '#94a3b8' }}>
                <Clock size={14} /> Multi-Tenant SLA &amp; Governance Ready
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="fw-semibold text-white mb-2" style={{ fontSize: 13 }}>Platform</div>
              <ul className="list-unstyled d-flex flex-column gap-1" style={{ fontSize: 13 }}>
                <li><a href="#features" onClick={(e) => jumpTo(e, 'features')} style={{ color: '#cbd5e1' }}>Features</a></li>
                <li><a href="#solutions" onClick={(e) => jumpTo(e, 'solutions')} style={{ color: '#cbd5e1' }}>Solutions</a></li>
                <li><a href="#integrations" onClick={(e) => jumpTo(e, 'integrations')} style={{ color: '#cbd5e1' }}>Zoho Integrations</a></li>
                <li><a href="#v2-roadmap" onClick={(e) => jumpTo(e, 'v2-roadmap')} style={{ color: '#cbd5e1' }}>Enterprise V2 Roadmap</a></li>
              </ul>
            </div>
            <div className="col-6 col-md-4">
              <div className="fw-semibold text-white mb-2" style={{ fontSize: 13 }}>Access &amp; Onboarding</div>
              <ul className="list-unstyled d-flex flex-column gap-1" style={{ fontSize: 13 }}>
                <li><Link to="/register" style={{ color: '#cbd5e1' }}>Create Organization Workspace</Link></li>
                <li><Link to="/login" style={{ color: '#cbd5e1' }}>Sign In / Google Workspace</Link></li>
                <li><Link to="/forgot-password" style={{ color: '#cbd5e1' }}>Forgot Password (6-Digit OTP)</Link></li>
                <li><Link to="/accept-invite" style={{ color: '#cbd5e1' }}>Accept Employee Invitation</Link></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
