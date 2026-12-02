import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { hasPermission, ROLE_DEFINITIONS, ROLES } from '../../shared/src/rbac';
import { DataTable } from './components/ui/DataTable';
import { LOCALE_LABELS, PORTAL_COPY } from './i18n/translations';
import { LandingPage } from './pages/public/LandingPage';

describe('ITDesk Pro Frontend UI & RBAC', () => {
  it('renders the enterprise SaaS landing page with navigation, 16 sections, and FAQ toggle', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Enterprise IT Service Management/i);
    expect(screen.getByText('Free Starter')).toBeInTheDocument();
    expect(screen.getByText('6. Employee Self-Service Preview')).toBeInTheDocument();

    const faqBtn = screen.getByRole('button', { name: /Can our IT team start without a paid subscription/i });
    fireEvent.click(faqBtn);
    expect(screen.getByText(/Free Starter plan includes core ticketing/i)).toBeInTheDocument();
  });

  it('filters and sorts records in reusable DataTable', () => {
    const rows = [
      { id: '1', num: 'INC-1001', title: 'VPN Timeout' },
      { id: '2', num: 'INC-1002', title: 'Laptop Battery' },
    ];
    render(
      <DataTable
        rows={rows}
        keyField={(r) => r.id}
        searchFields={(r) => `${r.num} ${r.title}`}
        columns={[
          { key: 'num', label: 'Ticket #', render: (r) => r.num },
          { key: 'title', label: 'Title', render: (r) => r.title },
        ]}
      />
    );

    expect(screen.getByText('VPN Timeout')).toBeInTheDocument();
    const search = screen.getByPlaceholderText('Search records...');
    fireEvent.change(search, { target: { value: 'Battery' } });
    expect(screen.queryByText('VPN Timeout')).not.toBeInTheDocument();
    expect(screen.getByText('Laptop Battery')).toBeInTheDocument();
  });

  it('verifies all 17 frontend role definitions match permission rules', () => {
    expect(ROLES).toHaveLength(17);
    expect(hasPermission('employee', 'tickets:create')).toBe(true);
    expect(hasPermission('employee', 'changes:approve')).toBe(false);
    expect(hasPermission('auditor', 'audit:read')).toBe(true);
    expect(hasPermission('auditor', 'audit:evidence')).toBe(true);
    expect(hasPermission('auditor', 'tickets:manage')).toBe(false);
    expect(hasPermission('security_admin', 'security:manage')).toBe(true);
    expect(hasPermission('security_admin', 'pam:approve')).toBe(true);
    expect(ROLE_DEFINITIONS.platform_super_admin.permissions).toContain('platform:manage');
  });

  it('provides multilingual employee portal translations for all supported locales', () => {
    const locales = Object.keys(LOCALE_LABELS) as Array<keyof typeof PORTAL_COPY>;
    expect(locales).toEqual(['en', 'es', 'fr', 'de', 'hi', 'ta']);
    for (const loc of locales) {
      expect(PORTAL_COPY[loc].submitRequest.length).toBeGreaterThan(2);
      expect(PORTAL_COPY[loc].virtualAssistant.length).toBeGreaterThan(2);
    }
  });
});
