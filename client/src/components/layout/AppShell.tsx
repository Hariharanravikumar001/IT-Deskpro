import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  FileCheck,
  GitBranch,
  Globe,
  Headphones,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Package,
  Plug,
  Server,
  Settings,
  Shield,
  ShoppingCart,
  Ticket,
  Users,
  Workflow,
  Wrench,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_DEFINITIONS } from '@shared/rbac';
import type { NotificationItem, SupportedLocale } from '@shared/types';
import { useAuth } from '../../context/AuthContext';
import { LOCALE_LABELS } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';

export interface NavItemConfig {
  id: string;
  label: string;
  path: string;
  icon: React.ReactNode;
}

export const ALL_NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Role Dashboard', path: '/app/dashboard', icon: <LayoutDashboard size={17} /> },
  { id: 'portal', label: 'Self-Service Portal', path: '/app/portal', icon: <Headphones size={17} /> },
  { id: 'command-center', label: 'Ops Command Center', path: '/app/command-center', icon: <Activity size={17} /> },
  { id: 'tickets', label: 'Tickets & Requests', path: '/app/tickets', icon: <Ticket size={17} /> },
  { id: 'incidents', label: 'Incidents', path: '/app/incidents', icon: <AlertTriangle size={17} /> },
  { id: 'problems', label: 'Problems & KEDB', path: '/app/problems', icon: <ClipboardList size={17} /> },
  { id: 'sla', label: 'SLAs & Escalation', path: '/app/sla', icon: <Clock size={17} /> },
  { id: 'assets', label: 'IT Assets & Licenses', path: '/app/assets', icon: <Package size={17} /> },
  { id: 'network', label: 'Network & IPAM', path: '/app/network', icon: <Network size={17} /> },
  { id: 'servers', label: 'Servers & Infra', path: '/app/servers', icon: <Server size={17} /> },
  { id: 'cmdb', label: 'CMDB & Dependencies', path: '/app/cmdb', icon: <Layers size={17} /> },
  { id: 'access', label: 'Access & Lifecycle', path: '/app/access', icon: <KeyRound size={17} /> },
  { id: 'catalog', label: 'Service Catalog', path: '/app/catalog', icon: <Briefcase size={17} /> },
  { id: 'approvals', label: 'Approvals', path: '/app/approvals', icon: <CheckCircle2 size={17} /> },
  { id: 'changes', label: 'Change Management', path: '/app/changes', icon: <GitBranch size={17} /> },
  { id: 'kb', label: 'Knowledge Base', path: '/app/kb', icon: <BookOpen size={17} /> },
  { id: 'remote', label: 'Remote Support', path: '/app/remote', icon: <Cpu size={17} /> },
  { id: 'maintenance', label: 'Maintenance', path: '/app/maintenance', icon: <Wrench size={17} /> },
  { id: 'vendors', label: 'Vendors & Contracts', path: '/app/vendors', icon: <Building2 size={17} /> },
  { id: 'procurement', label: 'Procurement', path: '/app/procurement', icon: <ShoppingCart size={17} /> },
  { id: 'appointments', label: 'Appointments & Loaners', path: '/app/appointments', icon: <Clock size={17} /> },
  { id: 'security', label: 'Security, PAM & CVEs', path: '/app/security', icon: <Shield size={17} /> },
  { id: 'workforce', label: 'Workforce & Budgets', path: '/app/workforce', icon: <Users size={17} /> },
  { id: 'analytics', label: 'IT Analytics & Health', path: '/app/analytics', icon: <Activity size={17} /> },
  { id: 'audit', label: 'Audit & Compliance', path: '/app/audit', icon: <FileCheck size={17} /> },
  { id: 'ai', label: 'AI-Assisted Support', path: '/app/ai', icon: <Bot size={17} /> },
  { id: 'automation', label: 'Workflow Automation', path: '/app/automation', icon: <Workflow size={17} /> },
  { id: 'users', label: 'Users & Roles', path: '/app/users', icon: <Users size={17} /> },
  { id: 'organizations', label: 'Organization & Units', path: '/app/organization', icon: <Building2 size={17} /> },
  { id: 'platform', label: 'Platform Tenants', path: '/app/platform', icon: <Globe size={17} /> },
  { id: 'integrations', label: 'Zoho Integrations', path: '/app/integrations', icon: <Plug size={17} /> },
  { id: 'admin', label: 'System Admin', path: '/app/admin', icon: <Settings size={17} /> },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, organization, logout, refreshSession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!user) return;
    apiRequest<NotificationItem[]>('/notifications')
      .then(setNotifications)
      .catch(() => {});
  }, [user, location.pathname]);

  if (!user || !organization) return null;

  const roleDef = ROLE_DEFINITIONS[user.role];
  const visibleNav = ALL_NAV_ITEMS.filter((item) => roleDef.navSections.includes(item.id));
  const currentNav = ALL_NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function markRead(id: string) {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.ROWID === id ? { ...n, is_read: true } : n)));
  }

  return (
    <div className="app-shell">
      <aside className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>ITDesk Pro</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{organization.name}</div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {visibleNav.map((item) => {
            const active = location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.id}
                to={item.path}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div style={{ padding: 14, borderTop: '1px solid #1e293b', fontSize: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', marginBottom: 4 }}>
            <Shield size={13} />
            <span>{roleDef.displayName}</span>
          </div>
          <div style={{ color: '#e2e8f0', fontWeight: 500, marginBottom: 8 }}>{user.full_name}</div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div>
              <div className="muted" style={{ fontSize: 11 }}>
                ITDesk Pro / {organization.plan_tier.replace(/_/g, ' ')} / {roleDef.displayName}
              </div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{currentNav?.label || roleDef.dashboardTitle}</div>
            </div>
          </div>

          <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative', flexWrap: 'wrap', maxWidth: '100%' }}>
            <select
              aria-label="Language"
              className="select"
              style={{ width: 'auto', maxWidth: 140, padding: '4px 8px', fontSize: 12 }}
              value={user.preferred_language || 'en'}
              onChange={async (e) => {
                const lang = e.target.value as SupportedLocale;
                await apiRequest('/auth/preferences', {
                  method: 'PATCH',
                  body: JSON.stringify({ preferred_language: lang }),
                });
                await refreshSession();
              }}
            >
              {(Object.keys(LOCALE_LABELS) as SupportedLocale[]).map((loc) => (
                <option key={loc} value={loc}>{LOCALE_LABELS[loc]}</option>
              ))}
            </select>
            {!organization.onboarding_completed && roleDef.navSections.includes('organizations') && (
              <Link to="/onboarding" className="btn btn-secondary btn-sm">
                Finish Onboarding
              </Link>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setNotifOpen(!notifOpen)}
              aria-label="Notification Center"
            >
              <Bell size={16} />
              <span>{unreadCount}</span>
            </button>

            {notifOpen && (
              <div
                className="card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 42,
                  width: 340,
                  maxWidth: 'calc(100vw - 24px)',
                  maxHeight: 400,
                  overflowY: 'auto',
                  zIndex: 300,
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                <div className="card-header">
                  <strong>Notifications ({unreadCount} unread)</strong>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNotifOpen(false)}>
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <div className="muted">No notifications yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {notifications.map((n) => (
                      <div
                        key={n.ROWID}
                        style={{
                          padding: 10,
                          borderRadius: 6,
                          background: n.is_read ? 'var(--bg-subtle)' : 'var(--brand-tint)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{n.title}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {n.message}
                        </div>
                        {!n.is_read && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ marginTop: 6 }}
                            onClick={() => void markRead(n.ROWID)}
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>
    </div>
  );
};
