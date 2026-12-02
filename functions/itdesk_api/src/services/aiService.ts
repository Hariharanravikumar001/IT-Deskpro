import type {
  AICopilotResponse,
  AIKbDraft,
  AIRcaDraft,
  AITriageSuggestion,
  CMDBRelationship,
  ChangeRequest,
  ITService,
  KnowledgeArticle,
  KnownError,
  SupportAppointment,
  Ticket,
  TicketComment,
  TicketPriority,
  TicketType,
} from '../../../../shared/src/types';

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const w of a) {
    if (b.has(w)) intersection += 1;
  }
  return intersection / (a.size + b.size - intersection);
}

export function analyzeTicketWithAI(
  title: string,
  description: string,
  existingTickets: Ticket[],
  articles: KnowledgeArticle[]
): AITriageSuggestion {
  const combined = `${title} ${description}`.toLowerCase();
  const queryTokens = tokenize(combined);
  const reasoning_factors: string[] = [];

  let suggested_category = 'General IT Support';
  let suggested_ticket_type: TicketType = 'service_request';
  let suggested_priority: TicketPriority = 'medium';

  if (/(vpn|wifi|wi-fi|router|switch|firewall|dns|latency|packet|network|internet)/.test(combined)) {
    suggested_category = 'Network & Connectivity';
    suggested_ticket_type = 'network';
    reasoning_factors.push('Matched network/connectivity keywords');
  } else if (/(server|vm|database|outage|down|500|cpu|memory|disk|prod|production|cluster)/.test(combined)) {
    suggested_category = 'Server & Infrastructure';
    suggested_ticket_type = 'incident';
    reasoning_factors.push('Matched server/infrastructure outage keywords');
  } else if (/(access|permission|role|sso|mfa|password|locked|login|account|provision)/.test(combined)) {
    suggested_category = 'Access & Identity';
    suggested_ticket_type = 'access';
    reasoning_factors.push('Matched identity/access keywords');
  } else if (/(laptop|monitor|keyboard|battery|dock|printer|hardware|screen|device)/.test(combined)) {
    suggested_category = 'Hardware Support';
    suggested_ticket_type = 'hardware';
    reasoning_factors.push('Matched physical device/hardware keywords');
  } else if (/(install|software|license|crash|driver|update|os|windows|mac|app)/.test(combined)) {
    suggested_category = 'Software & OS';
    suggested_ticket_type = 'software';
    reasoning_factors.push('Matched software/OS keywords');
  }

  if (/(outage|production down|all users|sev1|ransomware|breach|cannot work|critical)/.test(combined)) {
    suggested_priority = 'critical';
    if (suggested_ticket_type === 'service_request') suggested_ticket_type = 'incident';
    reasoning_factors.push('High business-impact / outage urgency indicators detected');
  } else if (/(urgent|blocked|failing|error|cannot login|broken|down)/.test(combined)) {
    suggested_priority = 'high';
    reasoning_factors.push('Service disruption or blocked workflow terms detected');
  } else if (/(how to|question|inquiry|request new|when)/.test(combined)) {
    suggested_priority = 'low';
    reasoning_factors.push('Informational or standard fulfillment phrasing detected');
  }

  const similar_tickets = existingTickets
    .map((t) => ({
      ticket: t,
      score: jaccard(queryTokens, tokenize(`${t.title} ${t.description} ${t.category}`)),
    }))
    .filter((x) => x.score >= 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => ({
      ROWID: x.ticket.ROWID,
      ticket_number: x.ticket.ticket_number,
      title: x.ticket.title,
      status: x.ticket.status,
    }));

  if (similar_tickets.length > 0) {
    reasoning_factors.push(`Found ${similar_tickets.length} similar historical ticket(s)`);
  }

  const recommended_kb = articles
    .filter((a) => a.status === 'published')
    .map((a) => ({
      article: a,
      score: jaccard(queryTokens, tokenize(`${a.title} ${a.content_md} ${a.category}`)),
    }))
    .filter((x) => x.score >= 0.1)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => ({
      ROWID: x.article.ROWID,
      title: x.article.title,
      category: x.article.category,
    }));

  const guidanceSteps: Record<string, string> = {
    'Network & Connectivity':
      '1. Verify client IP, DNS resolution, and VPN gateway status. 2. Check NetworkDevices status for affected location. 3. Escalate to Network Administrator if packet loss persists.',
    'Server & Infrastructure':
      '1. Verify host health in Servers inventory and check dependent services in CMDB. 2. Assess business impact for potential Major Incident escalation. 3. Review recent ChangeRequests on affected nodes.',
    'Access & Identity':
      '1. Confirm target user active status and department. 2. Verify manager/security approval before provisioning. 3. Enforce MFA verification for privileged roles.',
    'Hardware Support':
      '1. Check assigned asset warranty & maintenance history. 2. Run hardware diagnostics or schedule preventive maintenance. 3. Initiate replacement or procurement request if under defect.',
    'Software & OS':
      '1. Verify license seat availability in SoftwareLicenses. 2. Check KnownErrors database for matching OS/driver symptoms. 3. Schedule remote support session with user consent if needed.',
    'General IT Support':
      '1. Confirm reproduction steps and affected service. 2. Link relevant KB article or convert to Service Request if standard.',
  };

  return {
    suggested_category,
    suggested_priority,
    suggested_ticket_type,
    confidence: similar_tickets.length > 0 || recommended_kb.length > 0 ? 0.86 : 0.74,
    reasoning_factors,
    similar_tickets,
    recommended_kb,
    draft_guidance: guidanceSteps[suggested_category] || guidanceSteps['General IT Support'],
    requires_human_review: true,
  };
}

export function buildResolutionSummary(ticket: Ticket, commentCount: number): string {
  return [
    `Ticket ${ticket.ticket_number} (${ticket.title})`,
    `Category: ${ticket.category} | Priority: ${ticket.priority.toUpperCase()} | Status: ${ticket.status}`,
    `Timeline: ${commentCount} discussion entries recorded. SLA Breached: ${ticket.sla_breached ? 'Yes' : 'No'}.`,
    `Suggested Closeout Note (Review before sending): Issue investigated under ${ticket.category}; verified resolution steps with requester and linked operational checks.`,
  ].join('\n');
}

export function generateRcaAssistant(params: {
  problemId?: string;
  summaryText: string;
  changes: ChangeRequest[];
  cmdb: CMDBRelationship[];
  knownErrors: KnownError[];
}): AIRcaDraft {
  const qTokens = tokenize(params.summaryText);
  const contributing_changes = params.changes
    .filter((c) => ['approved', 'scheduled', 'implemented', 'rolled_back'].includes(c.status))
    .map((c) => ({
      change: c,
      score: jaccard(qTokens, tokenize(`${c.title} ${c.impact_analysis} ${c.implementation_plan}`)),
    }))
    .filter((x) => x.score >= 0.08 || x.change.risk_level === 'high')
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => ({
      ROWID: x.change.ROWID,
      change_number: x.change.change_number,
      title: x.change.title,
      status: x.change.status,
    }));

  const impacted_services = Array.from(
    new Set(params.cmdb.map((r) => `${r.source_label} -> ${r.target_label}`))
  ).slice(0, 5);

  const matchingKe = params.knownErrors.find(
    (ke) => jaccard(qTokens, tokenize(`${ke.title} ${ke.symptoms}`)) >= 0.1
  );

  const probable_causes: string[] = [];
  if (contributing_changes.length > 0) {
    probable_causes.push(
      `Recent change correlation: ${contributing_changes.map((c) => c.change_number).join(', ')} touched related components.`
    );
  }
  if (matchingKe) {
    probable_causes.push(`Matches Known Error "${matchingKe.title}": ${matchingKe.symptoms}`);
  }
  if (probable_causes.length === 0) {
    probable_causes.push(
      'Potential configuration drift, dependency saturation, or upstream network/identity degradation.'
    );
  }

  return {
    problem_id: params.problemId,
    probable_causes,
    contributing_changes,
    impacted_services,
    recommended_workaround:
      matchingKe?.workaround ||
      'Isolate affected service tier via CMDB dependency path, validate recent changes, and apply staged rollback or traffic failover.',
    requires_human_review: true,
  };
}

export function runTroubleshootingCopilot(params: {
  ticket: Ticket;
  comments: TicketComment[];
  question: string;
  articles: KnowledgeArticle[];
  knownErrors: KnownError[];
}): AICopilotResponse {
  const contextText = `${params.ticket.title} ${params.ticket.description} ${params.question} ${params.comments
    .map((c) => c.body)
    .join(' ')}`;
  const tokens = tokenize(contextText);

  const matched_known_errors = params.knownErrors
    .filter((ke) => ke.status === 'active')
    .map((ke) => ({ ke, score: jaccard(tokens, tokenize(`${ke.title} ${ke.symptoms} ${ke.workaround}`)) }))
    .filter((x) => x.score >= 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => ({ ROWID: x.ke.ROWID, title: x.ke.title, workaround: x.ke.workaround }));

  const matched_kb = params.articles
    .filter((a) => a.status === 'published')
    .map((a) => ({ a, score: jaccard(tokens, tokenize(`${a.title} ${a.content_md}`)) }))
    .filter((x) => x.score >= 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => ({ ROWID: x.a.ROWID, title: x.a.title, category: x.a.category }));

  const diagnostic_steps = [
    `1. Confirm scope & recent changes for ${params.ticket.ticket_number} (${params.ticket.category}).`,
    matched_known_errors[0]
      ? `2. Apply Known Error workaround (${matched_known_errors[0].title}): ${matched_known_errors[0].workaround}`
      : '2. Inspect service health, error logs, and dependent CMDB configuration items.',
    matched_kb[0]
      ? `3. Follow published KB guide: "${matched_kb[0].title}".`
      : '3. Request explicit user consent for a remote diagnostic session if issue is reproducible on endpoint.',
  ];

  return {
    ticket_id: params.ticket.ROWID,
    diagnostic_steps,
    matched_known_errors,
    matched_kb,
    recommended_next_action:
      params.ticket.priority === 'critical'
        ? 'Assess for Major Incident escalation and notify Service Desk Manager.'
        : 'Verify diagnostic step output with requester before resolving.',
    requires_human_review: true,
  };
}

export function draftKnowledgeFromTicket(ticket: Ticket, comments: TicketComment[]): AIKbDraft {
  const publicNotes = comments
    .filter((c) => !c.is_internal)
    .map((c) => `- ${c.body}`)
    .join('\n');

  const content_md = [
    `## Symptoms`,
    ticket.description,
    ``,
    `## Context`,
    `- **Ticket Reference:** ${ticket.ticket_number}`,
    `- **Category:** ${ticket.category}`,
    `- **Type:** ${ticket.ticket_type}`,
    ``,
    `## Resolution Steps (Draft — Requires Human Review)`,
    publicNotes || '- Verified root cause and applied standard remediation checklist.',
    ``,
    `## Verification`,
    `Confirm service health and user sign-off before publishing.`,
  ].join('\n');

  return {
    title: `How to Resolve: ${ticket.title}`,
    category: ticket.ticket_type === 'inquiry' ? 'faq' : 'troubleshooting',
    content_md,
    status: 'draft',
    requires_human_review: true,
  };
}

export function handleVirtualAssistantQuery(params: {
  message: string;
  userTickets: Ticket[];
  articles: KnowledgeArticle[];
  services: ITService[];
  appointments: SupportAppointment[];
}): {
  reply: string;
  matched_tickets: Array<{ ROWID: string; ticket_number: string; title: string; status: string }>;
  matched_kb: Array<{ ROWID: string; title: string; content_preview: string }>;
  suggested_ticket_draft?: { title: string; category: string; priority: TicketPriority };
} {
  const q = params.message.toLowerCase();
  const tokens = tokenize(q);

  if (/(status|my ticket|open ticket|track|appointment|booking)/.test(q)) {
    const open = params.userTickets.filter((t) => !['resolved', 'closed'].includes(t.status));
    const apptCount = params.appointments.filter((a) => a.status === 'scheduled').length;
    return {
      reply:
        open.length > 0
          ? `You currently have ${open.length} open ticket(s) and ${apptCount} scheduled appointment(s). Latest: ${open[0].ticket_number} (${open[0].status}).`
          : `You have no open tickets right now and ${apptCount} scheduled appointment(s).`,
      matched_tickets: open.slice(0, 4).map((t) => ({
        ROWID: t.ROWID,
        ticket_number: t.ticket_number,
        title: t.title,
        status: t.status,
      })),
      matched_kb: [],
    };
  }

  const kbMatches = params.articles
    .filter((a) => a.status === 'published')
    .map((a) => ({ a, score: jaccard(tokens, tokenize(`${a.title} ${a.content_md}`)) }))
    .filter((x) => x.score >= 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const triage = analyzeTicketWithAI(params.message, params.message, params.userTickets, params.articles);

  if (kbMatches.length > 0) {
    return {
      reply: `I found ${kbMatches.length} published Knowledge Base guide(s) for "${params.message}". Review these steps or confirm below to open a ${triage.suggested_category} ticket.`,
      matched_tickets: [],
      matched_kb: kbMatches.map((m) => ({
        ROWID: m.a.ROWID,
        title: m.a.title,
        content_preview: m.a.content_md.slice(0, 180),
      })),
      suggested_ticket_draft: {
        title: params.message.slice(0, 120),
        category: triage.suggested_category,
        priority: triage.suggested_priority,
      },
    };
  }

  return {
    reply: `No exact KB article matched "${params.message}". I prepared a draft ${triage.suggested_category} ticket (${triage.suggested_priority} priority) for you to confirm before submitting.`,
    matched_tickets: [],
    matched_kb: [],
    suggested_ticket_draft: {
      title: params.message.slice(0, 120),
      category: triage.suggested_category,
      priority: triage.suggested_priority,
    },
  };
}
