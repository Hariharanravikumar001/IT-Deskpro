import type { IntegrationConfig } from '../../../../shared/src/types';

export type ZohoProviderKey = IntegrationConfig['provider'];

export interface AdapterHealthResult {
  provider: ZohoProviderKey;
  status: IntegrationConfig['status'];
  message: string;
  capabilities: string[];
}

interface ProviderMetadata {
  envVars: string[];
  capabilities: string[];
  missingHint: string;
}

const PROVIDER_META: Record<ZohoProviderKey, ProviderMetadata> = {
  zoho_cliq: {
    envVars: ['ZOHO_CLIQ_WEBHOOK_URL', 'ZOHO_CLIQ_OAUTH_TOKEN'],
    capabilities: ['Incident channel alerts', 'Major incident bridge notifications', 'Approval reminders'],
    missingHint: 'Requires Zoho Organization membership and ZOHO_CLIQ_WEBHOOK_URL or Catalyst Connection.',
  },
  zoho_assist: {
    envVars: ['ZOHO_ASSIST_ORG_ID', 'ZOHO_ASSIST_OAUTH_TOKEN'],
    capabilities: ['On-demand remote support session', 'Unattended device diagnostics', 'Session report retrieval'],
    missingHint: 'Enable MCP/API in Zoho Assist (Settings -> SmartAssistance -> MCP) and configure ZOHO_ASSIST_ORG_ID.',
  },
  zoho_desk: {
    envVars: ['ZOHO_DESK_ORG_ID', 'ZOHO_DESK_OAUTH_TOKEN'],
    capabilities: ['External customer escalation sync', 'Department/support plan lookup'],
    missingHint: 'Requires Desk OAuth scope authorization (ZohoMCP currently returns SCOPE_MISMATCH).',
  },
  zoho_crm: {
    envVars: ['ZOHO_CRM_OAUTH_TOKEN'],
    capabilities: ['Account & vendor contact enrichment'],
    missingHint: 'Zoho CRM MCP plugin is not signed in; configure Catalyst Connection or sign in to zoho-crm-plugin.',
  },
  zoho_directory: {
    envVars: ['ZOHO_DIRECTORY_ORG_ID', 'ZOHO_DIRECTORY_OAUTH_TOKEN'],
    capabilities: ['Employee directory sync', 'Department & location provisioning'],
    missingHint: 'Requires a Zoho One / Zoho Directory organization.',
  },
  zoho_analytics: {
    envVars: ['ZOHO_ANALYTICS_WORKSPACE_ID', 'ZOHO_ANALYTICS_OAUTH_TOKEN'],
    capabilities: ['Executive BI dataset sync'],
    missingHint: 'No Zoho Analytics MCP server connected; configure Catalyst Connection if needed.',
  },
  zoho_workdrive: {
    envVars: ['ZOHO_WORKDRIVE_TEAM_ID', 'ZOHO_WORKDRIVE_OAUTH_TOKEN'],
    capabilities: ['Shared SOP & policy folder sync'],
    missingHint: 'No Zoho WorkDrive MCP server connected; Catalyst Stratus handles primary file storage.',
  },
  zoho_salesiq: {
    envVars: ['ZOHO_SALESIQ_APP_ID', 'ZOHO_SALESIQ_OAUTH_TOKEN'],
    capabilities: ['Live website chat intake'],
    missingHint: 'No Zoho SalesIQ MCP server connected; configure widget/API credentials when ready.',
  },
};

export function evaluateIntegrationHealth(
  provider: ZohoProviderKey,
  config?: IntegrationConfig | null
): AdapterHealthResult {
  const meta = PROVIDER_META[provider];
  const hasEnvCredential = meta.envVars.some((key) => Boolean(process.env[key]?.trim()));

  if (!config?.is_enabled && !hasEnvCredential) {
    return {
      provider,
      status: 'not_configured',
      message: meta.missingHint,
      capabilities: meta.capabilities,
    };
  }

  if (config?.is_enabled && !hasEnvCredential) {
    return {
      provider,
      status: 'auth_required',
      message: `Integration enabled in organization settings, but server credentials are not configured. ${meta.missingHint}`,
      capabilities: meta.capabilities,
    };
  }

  return {
    provider,
    status: 'connected',
    message: 'Server environment credentials detected and adapter is active.',
    capabilities: meta.capabilities,
  };
}

export async function dispatchCliqWebhookIfConfigured(
  title: string,
  text: string
): Promise<{ sent: boolean; reason?: string }> {
  const webhookUrl = process.env.ZOHO_CLIQ_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { sent: false, reason: 'ZOHO_CLIQ_WEBHOOK_URL not configured' };
  }
  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `*${title}*\n${text}` }),
    });
    return response.ok ? { sent: true } : { sent: false, reason: `HTTP ${response.status}` };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : 'Network error' };
  }
}

export const ALL_ZOHO_PROVIDERS = Object.keys(PROVIDER_META) as ZohoProviderKey[];
