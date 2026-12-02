import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ROLE_DEFINITIONS } from '@shared/rbac';
import { AppShell } from './components/layout/AppShell';
import { ErrorBanner, LoadingState } from './components/ui/Primitives';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  AiSupportPage,
  AnalyticsPage,
  AuditPage,
  AutomationPage,
  IntegrationsPage,
  OrganizationPage,
  PlatformTenantsPage,
  SystemAdminPage,
  UsersRolesPage,
} from './pages/app/AdminAnalyticsPages';
import {
  AccessLifecyclePage,
  ApprovalsPage,
  ChangesPage,
  KnowledgeBasePage,
  MaintenancePage,
  ProcurementPage,
  RemoteSupportPage,
  ServiceCatalogPage,
  VendorsContractsPage,
} from './pages/app/GovernancePages';
import {
  AppointmentsReservationsPage,
  SecurityGovernancePage,
  WorkforceBudgetPage,
} from './pages/app/EnterpriseExpansionPages';
import { AssetsPage, CmdbPage, NetworkPage, ServersPage } from './pages/app/InfraAssetsCmdbPage';
import { CommandCenterPage, EmployeePortalPage, RoleDashboardPage } from './pages/app/RoleDashboardPage';
import { IncidentsPage, ProblemsPage, SlaPage, TicketsPage } from './pages/app/TicketsIncidentsPage';
import {
  AcceptInvitePage,
  ForgotResetPasswordPage,
  LoginPage,
  OnboardingWizardPage,
  RegisterOrgPage,
} from './pages/auth/AuthPages';
import { LandingPage } from './pages/public/LandingPage';

class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-content">
          <ErrorBanner
            message={`View recovered from error: ${this.state.message}`}
            onRetry={() => this.setState({ hasError: false, message: '' })}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

const ProtectedApp: React.FC<{ children: React.ReactNode; section?: string }> = ({ children, section }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState label="Verifying ITDesk Pro session..." />;
  if (!user) return <Navigate to="/login" replace />;
  const allowedSections = ROLE_DEFINITIONS[user.role]?.navSections || [];
  const permitted = !section || section === 'dashboard' || allowedSections.includes(section);
  return (
    <AppShell>
      <RouteErrorBoundary>
        {permitted ? (
          children
        ) : (
          <ErrorBanner
            message={`Access restricted: role "${ROLE_DEFINITIONS[user.role]?.displayName || user.role}" does not have permission for this module.`}
          />
        )}
      </RouteErrorBoundary>
    </AppShell>
  );
};

const ProtectedOnboarding: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState />;
  if (!user) return <Navigate to="/login" replace />;
  return <OnboardingWizardPage />;
};

export const App: React.FC = () => (
  <AuthProvider>
    <HashRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterOrgPage />} />
        <Route path="/forgot-password" element={<ForgotResetPasswordPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />
        <Route path="/onboarding" element={<ProtectedOnboarding />} />

        <Route path="/app/dashboard" element={<ProtectedApp section="dashboard"><RoleDashboardPage /></ProtectedApp>} />
        <Route path="/app/portal" element={<ProtectedApp section="portal"><EmployeePortalPage /></ProtectedApp>} />
        <Route path="/app/command-center" element={<ProtectedApp section="command-center"><CommandCenterPage /></ProtectedApp>} />
        <Route path="/app/tickets" element={<ProtectedApp section="tickets"><TicketsPage /></ProtectedApp>} />
        <Route path="/app/incidents" element={<ProtectedApp section="incidents"><IncidentsPage /></ProtectedApp>} />
        <Route path="/app/problems" element={<ProtectedApp section="problems"><ProblemsPage /></ProtectedApp>} />
        <Route path="/app/sla" element={<ProtectedApp section="sla"><SlaPage /></ProtectedApp>} />
        <Route path="/app/assets" element={<ProtectedApp section="assets"><AssetsPage /></ProtectedApp>} />
        <Route path="/app/network" element={<ProtectedApp section="network"><NetworkPage /></ProtectedApp>} />
        <Route path="/app/servers" element={<ProtectedApp section="servers"><ServersPage /></ProtectedApp>} />
        <Route path="/app/cmdb" element={<ProtectedApp section="cmdb"><CmdbPage /></ProtectedApp>} />
        <Route path="/app/access" element={<ProtectedApp section="access"><AccessLifecyclePage /></ProtectedApp>} />
        <Route path="/app/catalog" element={<ProtectedApp section="catalog"><ServiceCatalogPage /></ProtectedApp>} />
        <Route path="/app/approvals" element={<ProtectedApp section="approvals"><ApprovalsPage /></ProtectedApp>} />
        <Route path="/app/changes" element={<ProtectedApp section="changes"><ChangesPage /></ProtectedApp>} />
        <Route path="/app/kb" element={<ProtectedApp section="kb"><KnowledgeBasePage /></ProtectedApp>} />
        <Route path="/app/remote" element={<ProtectedApp section="remote"><RemoteSupportPage /></ProtectedApp>} />
        <Route path="/app/maintenance" element={<ProtectedApp section="maintenance"><MaintenancePage /></ProtectedApp>} />
        <Route path="/app/vendors" element={<ProtectedApp section="vendors"><VendorsContractsPage /></ProtectedApp>} />
        <Route path="/app/procurement" element={<ProtectedApp section="procurement"><ProcurementPage /></ProtectedApp>} />
        <Route path="/app/appointments" element={<ProtectedApp section="appointments"><AppointmentsReservationsPage /></ProtectedApp>} />
        <Route path="/app/security" element={<ProtectedApp section="security"><SecurityGovernancePage /></ProtectedApp>} />
        <Route path="/app/workforce" element={<ProtectedApp section="workforce"><WorkforceBudgetPage /></ProtectedApp>} />
        <Route path="/app/analytics" element={<ProtectedApp section="analytics"><AnalyticsPage /></ProtectedApp>} />
        <Route path="/app/audit" element={<ProtectedApp section="audit"><AuditPage /></ProtectedApp>} />
        <Route path="/app/ai" element={<ProtectedApp section="ai"><AiSupportPage /></ProtectedApp>} />
        <Route path="/app/automation" element={<ProtectedApp section="automation"><AutomationPage /></ProtectedApp>} />
        <Route path="/app/users" element={<ProtectedApp section="users"><UsersRolesPage /></ProtectedApp>} />
        <Route path="/app/organization" element={<ProtectedApp section="organizations"><OrganizationPage /></ProtectedApp>} />
        <Route path="/app/platform" element={<ProtectedApp section="platform"><PlatformTenantsPage /></ProtectedApp>} />
        <Route path="/app/integrations" element={<ProtectedApp section="integrations"><IntegrationsPage /></ProtectedApp>} />
        <Route path="/app/admin" element={<ProtectedApp section="admin"><SystemAdminPage /></ProtectedApp>} />
        <Route path="/app/system" element={<Navigate to="/app/admin" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </AuthProvider>
);

export default App;
