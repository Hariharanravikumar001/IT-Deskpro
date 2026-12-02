import type { IDataStore } from '../datastore/store';
import type { AutomationRule, SLAConfiguration, SLAEvent, Ticket, TicketPriority } from '../../../../shared/src/types';
import { notifyUser } from './auditService';
import { dispatchCliqWebhookIfConfigured } from './zohoAdapters';

const DEFAULT_SLA_MINUTES: Record<TicketPriority, { response: number; resolution: number }> = {
  critical: { response: 15, resolution: 120 },
  high: { response: 60, resolution: 480 },
  medium: { response: 240, resolution: 1440 },
  low: { response: 480, resolution: 2880 },
};

export async function computeSlaDeadlines(
  store: IDataStore,
  orgId: string,
  priority: TicketPriority
): Promise<{ slaPolicyId: string; responseDueAt: string; resolutionDueAt: string }> {
  const configs = await store.list<SLAConfiguration>('SLAConfigurations', orgId, {
    filter: { priority, is_active: true },
  });
  const cfg = configs[0];
  const responseMinutes = cfg?.response_minutes ?? DEFAULT_SLA_MINUTES[priority].response;
  const resolutionMinutes = cfg?.resolution_minutes ?? DEFAULT_SLA_MINUTES[priority].resolution;
  const now = Date.now();
  return {
    slaPolicyId: cfg?.ROWID ?? `default_${priority}`,
    responseDueAt: new Date(now + responseMinutes * 60_000).toISOString(),
    resolutionDueAt: new Date(now + resolutionMinutes * 60_000).toISOString(),
  };
}

export async function evaluateTicketSlas(store: IDataStore, orgId: string): Promise<{ breached: number }> {
  const tickets = await store.list<Ticket>('Tickets', orgId);
  const nowIso = new Date().toISOString();
  let breached = 0;

  for (const ticket of tickets) {
    if (['resolved', 'closed'].includes(ticket.status) || ticket.sla_breached) continue;
    const responseBreach = !ticket.first_responded_at && ticket.response_due_at && ticket.response_due_at < nowIso;
    const resolutionBreach = ticket.resolution_due_at && ticket.resolution_due_at < nowIso;
    if (responseBreach || resolutionBreach) {
      breached += 1;
      await store.update<Ticket>('Tickets', ticket.ROWID, { sla_breached: true });
      await store.insert('SLAEvents', {
        org_id: orgId,
        ticket_id: ticket.ROWID,
        sla_config_id: ticket.sla_policy_id || 'default',
        event_type: resolutionBreach ? 'resolution_breach' : 'response_breach',
        triggered_at: nowIso,
        notified_users_json: JSON.stringify(ticket.assignee_id ? [ticket.assignee_id] : []),
      });
      if (ticket.assignee_id) {
        await notifyUser(store, {
          orgId,
          userId: ticket.assignee_id,
          type: 'sla',
          title: `SLA Breach: ${ticket.ticket_number}`,
          message: `Ticket "${ticket.title}" exceeded its SLA deadline.`,
          entityType: 'ticket',
          entityId: ticket.ROWID,
        });
      }
    }
  }
  return { breached };
}

export interface PredictiveSlaRisk {
  ticket_id: string;
  ticket_number: string;
  title: string;
  priority: TicketPriority;
  minutes_remaining: number;
  elapsed_pct: number;
  risk_level: 'warning' | 'imminent';
}

export async function predictSlaRisks(
  store: IDataStore,
  orgId: string,
  emitWarnings = false
): Promise<PredictiveSlaRisk[]> {
  const tickets = await store.list<Ticket>('Tickets', orgId);
  const existingWarnings = emitWarnings
    ? await store.list<SLAEvent>('SLAEvents', orgId, { filter: { event_type: 'predictive_warning' } })
    : [];
  const warnedTicketIds = new Set(existingWarnings.map((e) => e.ticket_id));

  const nowMs = Date.now();
  const risks: PredictiveSlaRisk[] = [];

  for (const t of tickets) {
    if (['resolved', 'closed'].includes(t.status) || t.sla_breached || !t.resolution_due_at) continue;
    const createdMs = new Date(t.CREATEDTIME || nowMs).getTime();
    const dueMs = new Date(t.resolution_due_at).getTime();
    if (!Number.isFinite(dueMs) || dueMs <= nowMs) continue;

    const totalMs = Math.max(60_000, dueMs - createdMs);
    const elapsedPct = Math.min(99, Math.round(((nowMs - createdMs) / totalMs) * 100));
    const minutesRemaining = Math.max(0, Math.round((dueMs - nowMs) / 60_000));

    if (elapsedPct >= 75 || minutesRemaining <= 30) {
      risks.push({
        ticket_id: t.ROWID,
        ticket_number: t.ticket_number,
        title: t.title,
        priority: t.priority,
        minutes_remaining: minutesRemaining,
        elapsed_pct: elapsedPct,
        risk_level: minutesRemaining <= 15 || elapsedPct >= 90 ? 'imminent' : 'warning',
      });

      if (emitWarnings && !warnedTicketIds.has(t.ROWID)) {
        warnedTicketIds.add(t.ROWID);
        await store.insert('SLAEvents', {
          org_id: orgId,
          ticket_id: t.ROWID,
          sla_config_id: t.sla_policy_id || 'default',
          event_type: 'predictive_warning',
          triggered_at: new Date().toISOString(),
          notified_users_json: JSON.stringify(t.assignee_id ? [t.assignee_id] : []),
        });
        if (t.assignee_id) {
          await notifyUser(store, {
            orgId,
            userId: t.assignee_id,
            type: 'sla',
            title: `Predictive SLA Alert: ${t.ticket_number}`,
            message: `Ticket "${t.title}" is at ${elapsedPct}% of its SLA window (${minutesRemaining}m remaining).`,
            entityType: 'ticket',
            entityId: t.ROWID,
          });
        }
      }
    }
  }

  return risks.sort((a, b) => a.minutes_remaining - b.minutes_remaining);
}

export async function runAutomationRules(
  store: IDataStore,
  orgId: string,
  triggerEvent: AutomationRule['trigger_event'],
  ticket: Ticket
): Promise<string[]> {
  const rules = await store.list<AutomationRule>('AutomationRules', orgId, {
    filter: { trigger_event: triggerEvent, is_active: true },
  });
  const executed: string[] = [];

  for (const rule of rules) {
    try {
      const conditions = JSON.parse(rule.conditions_json || '{}') as Record<string, unknown>;
      const matches = Object.entries(conditions).every(([k, v]) => {
        if (v === undefined || v === '') return true;
        return (ticket as unknown as Record<string, unknown>)[k] === v;
      });
      if (!matches) continue;

      const actions = JSON.parse(rule.actions_json || '{}') as {
        set_priority?: TicketPriority;
        set_status?: Ticket['status'];
        notify_cliq?: boolean;
      };
      const patch: Partial<Ticket> = {};
      if (actions.set_priority) patch.priority = actions.set_priority;
      if (actions.set_status) patch.status = actions.set_status;
      if (Object.keys(patch).length > 0) {
        await store.update<Ticket>('Tickets', ticket.ROWID, patch);
      }
      if (actions.notify_cliq) {
        await dispatchCliqWebhookIfConfigured(
          `Automation: ${rule.name}`,
          `${ticket.ticket_number} – ${ticket.title} [${ticket.priority}]`
        );
      }
      await store.update<AutomationRule>('AutomationRules', rule.ROWID, {
        execution_count: (rule.execution_count || 0) + 1,
      });
      executed.push(rule.name);
    } catch {
      // Skip malformed rule JSON safely
    }
  }
  return executed;
}
