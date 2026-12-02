import type { IDataStore } from '../datastore/store';
import { ALL_ZOHO_PROVIDERS } from './zohoAdapters';

export async function initializeTenantDefaults(store: IDataStore, orgId: string, ownerId: string): Promise<void> {
  const slaDefaults = [
    { name: 'Critical P1 SLA', priority: 'critical', response_minutes: 15, resolution_minutes: 120 },
    { name: 'High P2 SLA', priority: 'high', response_minutes: 60, resolution_minutes: 480 },
    { name: 'Medium P3 SLA', priority: 'medium', response_minutes: 240, resolution_minutes: 1440 },
    { name: 'Low P4 SLA', priority: 'low', response_minutes: 480, resolution_minutes: 2880 },
  ];

  for (const s of slaDefaults) {
    await store.insert('SLAConfigurations', {
      org_id: orgId,
      name: s.name,
      priority: s.priority,
      response_minutes: s.response_minutes,
      resolution_minutes: s.resolution_minutes,
      business_hours_json: JSON.stringify({ days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], start: '09:00', end: '18:00' }),
      holiday_calendar_json: '[]',
      escalation_rules_json: JSON.stringify({ notify_manager_at_pct: 80 }),
      is_active: true,
    });
  }

  const catalogServices = [
    { name: 'New Laptop / Workstation Request', category: 'Hardware', criticality: 'tier_2' },
    { name: 'VPN & Remote Access Provisioning', category: 'Network & Access', criticality: 'tier_1' },
    { name: 'SaaS Application License Request', category: 'Software', criticality: 'tier_2' },
    { name: 'Password Reset & MFA Recovery', category: 'Identity & Security', criticality: 'tier_1' },
  ];

  for (const svc of catalogServices) {
    await store.insert('Services', {
      org_id: orgId,
      name: svc.name,
      category: svc.category,
      description: `Standard IT service request workflow for ${svc.name}.`,
      criticality: svc.criticality,
      owner_id: ownerId,
      status: 'operational',
      catalog_enabled: true,
      request_template_json: JSON.stringify({ requires_justification: true }),
    });
  }

  for (const provider of ALL_ZOHO_PROVIDERS) {
    await store.insert('IntegrationConfigurations', {
      org_id: orgId,
      provider,
      is_enabled: false,
      status: 'not_configured',
      config_json: '{}',
      last_checked_at: new Date().toISOString(),
    });
  }
}
