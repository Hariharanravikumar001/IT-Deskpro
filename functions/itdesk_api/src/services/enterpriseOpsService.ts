import type {
  Asset,
  ITService,
  KnowledgeArticle,
  ServiceScorecard,
  SoftwareLicense,
  Ticket,
} from '../../../../shared/src/types';

const num = (val: unknown): number => {
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
};

export interface CorrelationCluster {
  cluster_key: string;
  reason: string;
  tickets: Array<{ ROWID: string; ticket_number: string; title: string; priority: string; status: string }>;
  recommended_action: string;
}

export function correlateActiveIncidents(tickets: Ticket[]): CorrelationCluster[] {
  const open = tickets.filter(
    (t) =>
      !['resolved', 'closed'].includes(t.status) &&
      ['incident', 'network', 'hardware', 'software'].includes(t.ticket_type)
  );

  const byKey = new Map<string, { reason: string; list: Ticket[] }>();

  for (const t of open) {
    const key = t.service_id
      ? `svc:${t.service_id}`
      : t.asset_id
        ? `asset:${t.asset_id}`
        : `cat:${t.category}`;
    const reason = t.service_id
      ? `Shared affected service (${t.service_id})`
      : t.asset_id
        ? `Shared affected asset (${t.asset_id})`
        : `Shared incident category (${t.category})`;
    const bucket = byKey.get(key) || { reason, list: [] };
    bucket.list.push(t);
    byKey.set(key, bucket);
  }

  const clusters: CorrelationCluster[] = [];
  for (const [cluster_key, data] of byKey.entries()) {
    if (data.list.length >= 2) {
      clusters.push({
        cluster_key,
        reason: data.reason,
        tickets: data.list.map((t) => ({
          ROWID: t.ROWID,
          ticket_number: t.ticket_number,
          title: t.title,
          priority: t.priority,
          status: t.status,
        })),
        recommended_action: 'Review cluster for shared root cause and link to a Problem record.',
      });
    }
  }
  return clusters;
}

export function computeServiceScorecards(services: ITService[], tickets: Ticket[]): ServiceScorecard[] {
  return services.map((svc) => {
    const scoped = tickets.filter((t) => t.service_id === svc.ROWID || t.category === svc.category);
    const openCount = scoped.filter((t) => !['resolved', 'closed'].includes(t.status)).length;
    const breached = scoped.filter((t) => t.sla_breached).length;
    const slaPct = scoped.length === 0 ? 100 : Math.round(((scoped.length - breached) / scoped.length) * 100);

    const resolved = scoped.filter((t) => t.resolved_at && t.CREATEDTIME);
    const avgResolutionHours =
      resolved.length === 0
        ? 0
        : Number(
            (
              resolved.reduce(
                (acc, t) => acc + Math.max(0, new Date(t.resolved_at!).getTime() - new Date(t.CREATEDTIME).getTime()),
                0
              ) /
              resolved.length /
              3_600_000
            ).toFixed(1)
          );

    const rated = scoped.filter((t) => t.feedback_rating !== null && t.feedback_rating !== undefined && num(t.feedback_rating) > 0);
    const avgCsat =
      rated.length === 0
        ? null
        : Number((rated.reduce((acc, t) => acc + num(t.feedback_rating), 0) / rated.length).toFixed(2));

    const csatPoints = avgCsat === null ? 20 : (avgCsat / 5) * 25;
    const statusPenalty = svc.status === 'outage' ? 30 : svc.status === 'degraded' ? 15 : 0;
    const score = Math.max(0, Math.min(100, Math.round(slaPct * 0.75 + csatPoints - statusPenalty)));
    const grade: ServiceScorecard['grade'] = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D';

    return {
      service_id: svc.ROWID,
      service_name: svc.name,
      category: svc.category,
      criticality: svc.criticality,
      total_tickets: scoped.length,
      open_tickets: openCount,
      sla_compliance_pct: slaPct,
      avg_resolution_hours: avgResolutionHours,
      avg_csat: avgCsat,
      score,
      grade,
    };
  });
}

export function computeEmployeeExperience(tickets: Ticket[], articles: KnowledgeArticle[]) {
  const rated = tickets.filter((t) => t.feedback_rating !== null && t.feedback_rating !== undefined && num(t.feedback_rating) > 0);
  const avgCsat =
    rated.length === 0 ? null : Number((rated.reduce((s, t) => s + num(t.feedback_rating), 0) / rated.length).toFixed(2));
  const breached = tickets.filter((t) => Boolean(t.sla_breached)).length;
  const slaIndex = tickets.length === 0 ? 100 : Math.round(((tickets.length - breached) / tickets.length) * 100);
  const helpfulVotes = articles.reduce((s, a) => s + num(a.helpful_count), 0);
  const notHelpfulVotes = articles.reduce((s, a) => s + num(a.not_helpful_count), 0);
  const totalVotes = helpfulVotes + notHelpfulVotes;
  const kbHelpfulnessPct = totalVotes === 0 ? 100 : Math.round((helpfulVotes / totalVotes) * 100);

  const csatComponent = avgCsat === null ? 80 : (avgCsat / 5) * 100;
  const exsScore = Math.round(csatComponent * 0.5 + slaIndex * 0.35 + kbHelpfulnessPct * 0.15);

  return {
    exs_score: exsScore,
    avg_csat: avgCsat,
    feedback_count: rated.length,
    sla_satisfaction_index: slaIndex,
    kb_helpfulness_pct: kbHelpfulnessPct,
    detractors_count: rated.filter((t) => num(t.feedback_rating) <= 2).length,
  };
}

export function computeLicenseCompliance(licenses: SoftwareLicense[]) {
  return licenses.map((l) => {
    const totalSeats = num(l.total_seats);
    const usedSeats = num(l.used_seats);
    const annualCost = num(l.annual_cost);
    const utilizationPct = totalSeats === 0 ? 0 : Math.round((usedSeats / totalSeats) * 100);
    const compliance_status =
      usedSeats > totalSeats
        ? 'over_allocated'
        : utilizationPct < 50 && totalSeats >= 5
          ? 'under_utilized'
          : 'compliant';
    const unusedSeats = Math.max(0, totalSeats - usedSeats);
    const perSeatCost = totalSeats > 0 ? annualCost / totalSeats : 0;
    return {
      ...l,
      total_seats: totalSeats,
      used_seats: usedSeats,
      annual_cost: annualCost,
      utilization_pct: utilizationPct,
      compliance_status,
      reclaimable_annual_savings: compliance_status === 'under_utilized' ? Math.round(unusedSeats * perSeatCost) : 0,
    };
  });
}

export function computeAssetLifecycleIntelligence(assets: Asset[], licenses: SoftwareLicense[]) {
  const now = Date.now();
  const totalHardwareValue = assets.reduce((sum, a) => sum + Number(a.purchase_cost || 0), 0);
  const totalAnnualLicenseSpend = licenses.reduce((sum, l) => sum + Number(l.annual_cost || 0), 0);
  const unusedSeats = licenses.reduce((sum, l) => sum + Math.max(0, Number(l.total_seats) - Number(l.used_seats)), 0);

  const warrantyDays = (expiry?: string) =>
    expiry ? Math.round((new Date(expiry).getTime() - now) / 86_400_000) : null;

  const expiring60 = assets.filter((a) => {
    const d = warrantyDays(a.warranty_expiry);
    return d !== null && d >= 0 && d <= 60;
  });

  const eolCandidates = assets.filter((a) => {
    if (!a.purchase_date) return false;
    const ageDays = (now - new Date(a.purchase_date).getTime()) / 86_400_000;
    return ageDays >= 365 * 3;
  });

  const estimatedReplacementBudget = eolCandidates.reduce((s, a) => s + Number(a.purchase_cost || 1200), 0);

  return {
    total_assets: assets.length,
    assigned_assets: assets.filter((a) => a.status === 'assigned').length,
    in_stock_assets: assets.filter((a) => a.status === 'in_stock').length,
    total_hardware_value: totalHardwareValue,
    total_annual_license_spend: totalAnnualLicenseSpend,
    unused_license_seats: unusedSeats,
    expiring_warranties_60d: expiring60.length,
    eol_candidates_count: eolCandidates.length,
    eol_candidates: eolCandidates.map((a) => ({ ROWID: a.ROWID, asset_tag: a.asset_tag, name: a.name, purchase_date: a.purchase_date })),
    estimated_replacement_budget: estimatedReplacementBudget,
  };
}
