import type { IDataStore } from '../datastore/store';

export async function recordAudit(
  store: IDataStore,
  params: {
    orgId: string;
    actorId: string;
    actorEmail: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
  }
): Promise<void> {
  await store.insert('AuditLogs', {
    org_id: params.orgId,
    actor_id: params.actorId,
    actor_email: params.actorEmail,
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId ?? '',
    details_json: JSON.stringify(params.details ?? {}),
    ip_address: params.ipAddress ?? '',
  });
}

export async function notifyUser(
  store: IDataStore,
  params: {
    orgId: string;
    userId: string;
    type: 'sla' | 'escalation' | 'approval' | 'maintenance' | 'ticket' | 'system';
    title: string;
    message: string;
    entityType?: string;
    entityId?: string;
  }
): Promise<void> {
  await store.insert('Notifications', {
    org_id: params.orgId,
    user_id: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    entity_type: params.entityType ?? '',
    entity_id: params.entityId ?? '',
    is_read: false,
  });
}
