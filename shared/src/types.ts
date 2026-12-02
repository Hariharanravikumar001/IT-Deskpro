import type { RoleKey } from './rbac';

export type PlanTier = 'free_starter' | 'growth' | 'enterprise';
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type TicketSeverity = 'sev4' | 'sev3' | 'sev2' | 'sev1';
export type TicketType =
  | 'incident'
  | 'service_request'
  | 'hardware'
  | 'software'
  | 'network'
  | 'access'
  | 'inquiry';
export type TicketStatus =
  | 'new'
  | 'triaged'
  | 'in_progress'
  | 'pending_user'
  | 'escalated'
  | 'resolved'
  | 'closed'
  | 'reopened';

export interface Organization {
  ROWID: string;
  name: string;
  slug: string;
  domain: string;
  industry: string;
  timezone: string;
  plan_tier: PlanTier;
  subscription_status: 'active' | 'trial' | 'past_due';
  onboarding_completed: boolean;
  settings_json: string;
  CREATEDTIME: string;
}

export interface Department {
  ROWID: string;
  org_id: string;
  business_unit_id?: string;
  name: string;
  manager_user_id?: string;
  cost_center?: string;
}

export interface Location {
  ROWID: string;
  org_id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  timezone: string;
  is_primary: boolean;
}

export interface BusinessUnit {
  ROWID: string;
  org_id: string;
  name: string;
  code: string;
  head_user_id?: string;
}

export type SupportedLocale = 'en' | 'es' | 'fr' | 'de' | 'hi' | 'ta';

export interface User {
  ROWID: string;
  org_id: string;
  email: string;
  full_name: string;
  role: RoleKey;
  department_id?: string;
  location_id?: string;
  job_title?: string;
  preferred_language?: SupportedLocale;
  status: 'pending_verification' | 'active' | 'deactivated';
  email_verified: boolean;
  mfa_enabled: boolean;
  sso_provider?: string;
  last_login_at?: string;
  CREATEDTIME: string;
}

export interface Ticket {
  ROWID: string;
  org_id: string;
  ticket_number: string;
  title: string;
  description: string;
  ticket_type: TicketType;
  category: string;
  priority: TicketPriority;
  severity: TicketSeverity;
  status: TicketStatus;
  locale?: SupportedLocale;
  requester_id: string;
  assignee_id?: string;
  department_id?: string;
  asset_id?: string;
  service_id?: string;
  sla_policy_id?: string;
  response_due_at?: string;
  resolution_due_at?: string;
  first_responded_at?: string;
  resolved_at?: string;
  sla_breached: boolean;
  duplicate_of_ticket_id?: string;
  ai_suggestion_json?: string;
  feedback_rating?: number;
  feedback_comment?: string;
  custom_fields_json?: string;
  CREATEDTIME: string;
  MODIFIEDTIME: string;
}

export interface TicketComment {
  ROWID: string;
  org_id: string;
  ticket_id: string;
  author_id: string;
  author_name?: string;
  body: string;
  is_internal: boolean;
  CREATEDTIME: string;
}

export interface TicketAttachment {
  ROWID: string;
  org_id: string;
  ticket_id: string;
  uploaded_by: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  stratus_bucket: string;
  stratus_key: string;
  CREATEDTIME: string;
}

export interface TicketHistoryEntry {
  ROWID: string;
  org_id: string;
  ticket_id: string;
  actor_id: string;
  field_name: string;
  old_value: string;
  new_value: string;
  CREATEDTIME: string;
}

export interface IncidentRecord {
  ROWID: string;
  org_id: string;
  ticket_id: string;
  impact: 'low' | 'medium' | 'high' | 'enterprise';
  urgency: 'low' | 'medium' | 'high' | 'critical';
  is_major_incident: boolean;
  commander_id?: string;
  bridge_channel?: string;
  business_impact_summary: string;
  verified_by?: string;
  verified_at?: string;
  CREATEDTIME: string;
}

export interface ProblemRecord {
  ROWID: string;
  org_id: string;
  problem_number: string;
  title: string;
  description: string;
  status: 'investigating' | 'rca_identified' | 'known_error' | 'resolved' | 'closed';
  owner_id?: string;
  root_cause?: string;
  workaround?: string;
  permanent_fix?: string;
  related_ticket_ids_json: string;
  CREATEDTIME: string;
}

export interface KnownError {
  ROWID: string;
  org_id: string;
  problem_id: string;
  title: string;
  symptoms: string;
  workaround: string;
  kb_article_id?: string;
  status: 'active' | 'retired';
}

export interface SLAConfiguration {
  ROWID: string;
  org_id: string;
  name: string;
  priority: TicketPriority;
  response_minutes: number;
  resolution_minutes: number;
  business_hours_json: string;
  holiday_calendar_json: string;
  escalation_rules_json: string;
  is_active: boolean;
}

export interface SLAEvent {
  ROWID: string;
  org_id: string;
  ticket_id: string;
  sla_config_id: string;
  event_type:
    | 'response_warning'
    | 'response_breach'
    | 'resolution_warning'
    | 'resolution_breach'
    | 'predictive_warning'
    | 'escalated';
  triggered_at: string;
  notified_users_json: string;
}

export interface Asset {
  ROWID: string;
  org_id: string;
  asset_tag: string;
  name: string;
  asset_type: 'laptop' | 'desktop' | 'mobile' | 'peripheral' | 'appliance';
  manufacturer: string;
  model: string;
  serial_number: string;
  status: 'in_stock' | 'assigned' | 'maintenance' | 'retired' | 'disposed';
  location_id?: string;
  assigned_user_id?: string;
  purchase_date?: string;
  purchase_cost: number;
  warranty_expiry?: string;
  specs_json?: string;
  CREATEDTIME: string;
}

export interface SoftwareLicense {
  ROWID: string;
  org_id: string;
  software_name: string;
  vendor_id?: string;
  license_type: 'per_seat' | 'site' | 'floating';
  total_seats: number;
  used_seats: number;
  annual_cost: number;
  renewal_date?: string;
  assigned_users_json: string;
}

export interface NetworkDevice {
  ROWID: string;
  org_id: string;
  hostname: string;
  device_type: 'router' | 'switch' | 'firewall' | 'access_point' | 'vpn_gateway';
  ip_address: string;
  subnet: string;
  vlan?: string;
  location_id?: string;
  firmware_version?: string;
  status: 'operational' | 'degraded' | 'down' | 'maintenance';
}

export interface ServerRecord {
  ROWID: string;
  org_id: string;
  hostname: string;
  environment: 'production' | 'staging' | 'development' | 'dr';
  os_name: string;
  ip_address: string;
  cpu_cores: number;
  memory_gb: number;
  storage_gb: number;
  owner_id?: string;
  location_id?: string;
  status: 'healthy' | 'degraded' | 'maintenance' | 'offline';
}

export interface ITService {
  ROWID: string;
  org_id: string;
  name: string;
  category: string;
  description: string;
  criticality: 'tier_1' | 'tier_2' | 'tier_3';
  owner_id?: string;
  status: 'operational' | 'degraded' | 'outage';
  catalog_enabled: boolean;
  request_template_json?: string;
  sla_config_id?: string;
}

export interface CMDBRelationship {
  ROWID: string;
  org_id: string;
  source_type: 'asset' | 'server' | 'network' | 'service' | 'license';
  source_id: string;
  source_label: string;
  relationship_type: 'depends_on' | 'hosts' | 'connects_to' | 'uses';
  target_type: 'asset' | 'server' | 'network' | 'service' | 'license';
  target_id: string;
  target_label: string;
  criticality: 'low' | 'medium' | 'high';
}

export interface AccessRequest {
  ROWID: string;
  org_id: string;
  requester_id: string;
  target_user_id: string;
  application_name: string;
  access_level: string;
  justification: string;
  status: 'pending_approval' | 'approved' | 'provisioned' | 'revoked' | 'rejected';
  provisioned_by?: string;
  CREATEDTIME: string;
}

export interface LifecycleWorkflow {
  ROWID: string;
  org_id: string;
  workflow_type: 'onboarding' | 'offboarding';
  employee_name: string;
  employee_email: string;
  department_id?: string;
  target_date: string;
  checklist_json: string;
  status: 'pending' | 'in_progress' | 'completed';
  CREATEDTIME: string;
}

export interface ChangeRequest {
  ROWID: string;
  org_id: string;
  change_number: string;
  title: string;
  change_type: 'standard' | 'normal' | 'emergency';
  risk_level: 'low' | 'medium' | 'high';
  impact_analysis: string;
  implementation_plan: string;
  rollback_plan: string;
  post_impl_review?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'scheduled' | 'implemented' | 'rolled_back' | 'rejected';
  requester_id: string;
  scheduled_start?: string;
  scheduled_end?: string;
  affected_service_ids_json: string;
  CREATEDTIME: string;
}

export interface ApprovalRecord {
  ROWID: string;
  org_id: string;
  entity_type: 'change' | 'access' | 'procurement' | 'service_request';
  entity_id: string;
  entity_title: string;
  step_order: number;
  approver_role: RoleKey;
  approver_user_id?: string;
  decision: 'pending' | 'approved' | 'rejected';
  decision_reason?: string;
  decided_at?: string;
  CREATEDTIME: string;
}

export interface KnowledgeArticle {
  ROWID: string;
  org_id: string;
  title: string;
  category: 'troubleshooting' | 'faq' | 'sop' | 'policy';
  locale?: SupportedLocale;
  content_md: string;
  tags_json: string;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  version: number;
  version_history_json: string;
  author_id: string;
  reviewer_id?: string;
  helpful_count: number;
  not_helpful_count: number;
  improvement_notes?: string;
  CREATEDTIME: string;
}

export interface RemoteSession {
  ROWID: string;
  org_id: string;
  ticket_id: string;
  requester_id: string;
  technician_id?: string;
  provider: 'zoho_assist' | 'internal_session';
  external_session_ref?: string;
  user_consent: boolean;
  consent_at?: string;
  status: 'requested' | 'consented' | 'active' | 'completed' | 'cancelled';
  notes?: string;
  CREATEDTIME: string;
}

export interface MaintenanceSchedule {
  ROWID: string;
  org_id: string;
  title: string;
  target_type: 'server' | 'network' | 'asset' | 'service';
  target_id: string;
  frequency: 'one_time' | 'weekly' | 'monthly' | 'quarterly';
  next_due_at: string;
  assigned_to?: string;
  checklist_json: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'overdue';
  last_completed_at?: string;
}

export interface Vendor {
  ROWID: string;
  org_id: string;
  name: string;
  contact_name: string;
  contact_email: string;
  category: string;
  performance_score: number;
  status: 'active' | 'inactive';
}

export interface Contract {
  ROWID: string;
  org_id: string;
  vendor_id: string;
  contract_number: string;
  title: string;
  start_date: string;
  end_date: string;
  annual_value: number;
  sla_terms: string;
  status: 'active' | 'expiring_soon' | 'expired' | 'terminated';
}

export interface PurchaseRequest {
  ROWID: string;
  org_id: string;
  pr_number: string;
  title: string;
  item_type: 'hardware' | 'software' | 'network' | 'service';
  quantity: number;
  estimated_cost: number;
  vendor_id?: string;
  quote_ref?: string;
  justification: string;
  requester_id: string;
  status: 'pending_approval' | 'approved' | 'ordered' | 'received' | 'rejected';
  CREATEDTIME: string;
}

export interface NotificationItem {
  ROWID: string;
  org_id: string;
  user_id: string;
  type: 'sla' | 'escalation' | 'approval' | 'maintenance' | 'ticket' | 'system';
  title: string;
  message: string;
  entity_type?: string;
  entity_id?: string;
  is_read: boolean;
  CREATEDTIME: string;
}

export interface AuditLog {
  ROWID: string;
  org_id: string;
  actor_id: string;
  actor_email: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  details_json: string;
  ip_address?: string;
  CREATEDTIME: string;
}

export interface IntegrationConfig {
  ROWID: string;
  org_id: string;
  provider:
    | 'zoho_cliq'
    | 'zoho_assist'
    | 'zoho_desk'
    | 'zoho_crm'
    | 'zoho_directory'
    | 'zoho_analytics'
    | 'zoho_workdrive'
    | 'zoho_salesiq';
  is_enabled: boolean;
  status: 'connected' | 'not_configured' | 'auth_required' | 'error';
  config_json: string;
  last_checked_at?: string;
  last_error?: string;
}

export interface AutomationRule {
  ROWID: string;
  org_id: string;
  name: string;
  trigger_event: 'ticket_created' | 'ticket_updated' | 'sla_breach' | 'change_submitted' | 'asset_warranty_expiring';
  conditions_json: string;
  actions_json: string;
  is_active: boolean;
  execution_count: number;
}

export interface AITriageSuggestion {
  suggested_category: string;
  suggested_priority: TicketPriority;
  suggested_ticket_type: TicketType;
  confidence: number;
  reasoning_factors?: string[];
  similar_tickets: Array<{ ROWID: string; ticket_number: string; title: string; status: TicketStatus }>;
  recommended_kb: Array<{ ROWID: string; title: string; category: string }>;
  draft_guidance: string;
  requires_human_review: true;
}

export interface AIRcaDraft {
  problem_id?: string;
  probable_causes: string[];
  contributing_changes: Array<{ ROWID: string; change_number: string; title: string; status: string }>;
  impacted_services: string[];
  recommended_workaround: string;
  requires_human_review: true;
}

export interface AICopilotResponse {
  ticket_id: string;
  diagnostic_steps: string[];
  matched_known_errors: Array<{ ROWID: string; title: string; workaround: string }>;
  matched_kb: Array<{ ROWID: string; title: string; category: string }>;
  recommended_next_action: string;
  requires_human_review: true;
}

export interface AIKbDraft {
  title: string;
  category: KnowledgeArticle['category'];
  content_md: string;
  status: 'draft';
  requires_human_review: true;
}

export interface MonitoringEvent {
  ROWID: string;
  org_id: string;
  source: string;
  ci_type: 'server' | 'network' | 'service' | 'asset';
  ci_id: string;
  severity: 'info' | 'warning' | 'high' | 'critical';
  metric_name: string;
  message: string;
  status: 'open' | 'correlated' | 'acknowledged' | 'resolved';
  linked_ticket_id?: string;
  occurred_at: string;
}

export interface Runbook {
  ROWID: string;
  org_id: string;
  name: string;
  category: string;
  description: string;
  steps_json: string;
  requires_approval: boolean;
  is_active: boolean;
  execution_count: number;
}

export interface RunbookExecution {
  ROWID: string;
  org_id: string;
  runbook_id: string;
  runbook_name: string;
  target_ref: string;
  executed_by: string;
  approved_by?: string;
  status: 'completed' | 'failed';
  output_summary: string;
  CREATEDTIME: string;
}

export interface SupportAppointment {
  ROWID: string;
  org_id: string;
  requester_id: string;
  engineer_id?: string;
  topic: string;
  mode: 'in_person' | 'remote';
  location_id?: string;
  scheduled_at: string;
  duration_minutes: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  CREATEDTIME: string;
}

export interface EquipmentReservation {
  ROWID: string;
  org_id: string;
  asset_id: string;
  asset_label?: string;
  requester_id: string;
  start_date: string;
  end_date: string;
  purpose: string;
  status: 'pending' | 'approved' | 'checked_out' | 'returned' | 'rejected';
  CREATEDTIME: string;
}

export interface PrivilegedAccessRequest {
  ROWID: string;
  org_id: string;
  requester_id: string;
  target_resource: string;
  privilege_scope: string;
  duration_minutes: number;
  justification: string;
  ticket_id?: string;
  status: 'pending_approval' | 'active' | 'expired' | 'revoked' | 'rejected';
  approved_by?: string;
  expires_at?: string;
  CREATEDTIME: string;
}

export interface AccessCertification {
  ROWID: string;
  org_id: string;
  campaign_name: string;
  target_user_id: string;
  target_user_email?: string;
  entitlement_summary: string;
  reviewer_id: string;
  due_date: string;
  decision: 'pending' | 'certified' | 'revoked';
  review_notes?: string;
  decided_at?: string;
  CREATEDTIME: string;
}

export interface SecurityIncident {
  ROWID: string;
  org_id: string;
  incident_code: string;
  title: string;
  tlp_level: 'white' | 'green' | 'amber' | 'red';
  threat_category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  containment_status: 'investigating' | 'contained' | 'eradicated' | 'recovered';
  ioc_notes: string;
  commander_id: string;
  CREATEDTIME: string;
}

export interface VulnerabilityRecord {
  ROWID: string;
  org_id: string;
  cve_id: string;
  title: string;
  cvss_score: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  affected_ci_id: string;
  remediation_plan: string;
  remediation_due_at: string;
  status: 'open' | 'in_remediation' | 'patched' | 'accepted_risk';
  CREATEDTIME: string;
}

export interface AuditEvidenceRecord {
  ROWID: string;
  org_id: string;
  framework: 'SOC2' | 'ISO27001' | 'HIPAA' | 'GDPR' | 'PCI';
  control_code: string;
  title: string;
  notes: string;
  stratus_key?: string;
  submitted_by: string;
  verified_by?: string;
  status: 'submitted' | 'verified' | 'needs_revision';
  CREATEDTIME: string;
}

export interface ITBudget {
  ROWID: string;
  org_id: string;
  fiscal_year: string;
  category: 'hardware' | 'software' | 'network' | 'service' | 'operations';
  department_id?: string;
  allocated_amount: number;
  notes?: string;
}

export interface EngineerProfile {
  ROWID: string;
  org_id: string;
  user_id: string;
  user_name?: string;
  skills_json: string;
  certifications_json: string;
  max_concurrent_tickets: number;
  availability_status: 'available' | 'busy' | 'offline';
}

export interface ServiceScorecard {
  service_id: string;
  service_name: string;
  category: string;
  criticality: string;
  total_tickets: number;
  open_tickets: number;
  sla_compliance_pct: number;
  avg_resolution_hours: number;
  avg_csat: number | null;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
}
