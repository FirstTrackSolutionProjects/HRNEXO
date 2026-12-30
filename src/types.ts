export * from './types/hr';
export * from './types/employee-partner';

export type Role = 'SUPER_ADMIN' | 'COMPANY_ADMIN' | 'HR' | 'EMPLOYEE' | 'PARTNER';

export type PartnerType = 'HIRING' | 'COMPLIANCE_CA';

export type PlanCode = 'BASIC' | 'PRO' | 'ENTERPRISE';

export type FeatureCode =
  | 'employee_lifecycle'
  | 'attendance'
  | 'geo_attendance'
  | 'leave_management'
  | 'asset_management'
  | 'document_letters'
  | 'recruitment_tracker'
  | 'partner_portal'
  | 'payroll'
  | 'reimbursements'
  | 'task_kanban'
  | 'meeting_scheduler'
  | 'audit_tracker'
  | 'compliance_partner';

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  tenant_id: number | null;
  must_change_password?: number | boolean;
  employee_id: number | null;
  partner_id: number | null;
  partner_type: PartnerType | null;
}

export interface TenantInfo {
  id: number;
  name: string;
  subdomain: string;
  status: 'ACTIVE' | 'SUSPENDED';
  plan_code: PlanCode;
  plan_name: string;
}

export interface EmployeeProfileSummary {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  work_email: string;
  status: string;
  date_of_joining: string;
  department: string | null;
  designation: string | null;
}

export interface TeamMember {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  work_email: string;
  status: string;
  designation_title: string | null;
}

export interface FeatureEntitlement {
  code: FeatureCode | string;
  name: string;
  enabled: boolean | number;
}

export interface SubscriptionInfo {
  id: number;
  tenant_id: number;
  plan_id: number;
  billing_cycle: 'MONTHLY' | 'YEARLY';
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
  trial_ends_at: string | null;
  current_period_start: string;
  current_period_end: string;
  amount: number;
  currency: string;
}

export interface AuthMeResponse {
  user: AuthUser;
  tenant: TenantInfo | null;
  employee: EmployeeProfileSummary | null;
  permissions: string[];
  is_manager?: boolean;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  user: AuthUser;
  tenant: TenantInfo | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[] | unknown;
    request_id?: string;
  };
}

export interface RegisterTenantInput {
  company_name: string;
  subdomain: string;
  admin_name: string;
  admin_email: string;
  password: string;
  plan_code?: PlanCode;
}

/* ---- Superadmin ---- */

export interface SuperadminTenantRow {
  id: number;
  name: string;
  subdomain: string;
  status: 'ACTIVE' | 'SUSPENDED';
  created_at: string;
  plan_code: PlanCode;
  employee_count: number;
  subscription_status: string | null;
}

export interface SuperadminDashboardData {
  tenants: { total: number; active: number; suspended: number; new_30d: number };
  subscriptions: Array<{ status: string; count: number }>;
  users: { total_users: number; total_employees: number };
  mrr: number;
  email_queue: { queued?: number; sent?: number; failed?: number } | null;
}

export interface SuperadminTenantDetail {
  tenant: {
    id: number;
    name: string;
    subdomain: string;
    status: 'ACTIVE' | 'SUSPENDED';
    suspended_reason: string | null;
    plan_id: number;
    plan_code: PlanCode;
    plan_name: string;
    created_at: string;
  };
  settings: CompanySettingsData | null;
  subscription: SubscriptionInfo | null;
  counts: { users: number; employees: number; partners: number };
  feature_overrides: Array<{
    code: string;
    is_enabled: number;
    limit_value: number | null;
    reason: string | null;
  }>;
  admins: Array<{
    id: number;
    email: string;
    full_name: string;
    is_active: number;
    last_login_at: string | null;
  }>;
}

export interface FeatureRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface PlanRow {
  id: number;
  code: PlanCode;
  name: string;
  description: string | null;
  price_monthly: number;
  price_yearly: number;
  currency: string;
  max_employees: number | null;
  max_hr_users: number | null;
  is_active: number;
  features: Array<{ code: string; limit_value: number | null }>;
}

export interface RevenueSummary {
  monthly: Array<{ month: string; revenue: number; invoices: number }>;
  by_plan: Array<{ plan_code: PlanCode; tenants: number; mrr: number }>;
  totals: { collected: number; outstanding: number };
}

export interface SubscriptionInvoiceRow {
  id: number;
  tenant_id: number;
  tenant_name: string;
  invoice_number: string;
  amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'OVERDUE' | 'VOID';
  period_start: string;
  period_end: string;
  issued_at: string | null;
  due_date: string | null;
  paid_at: string | null;
  payment_method: string | null;
  payment_reference: string | null;
}

export interface EmailLogRow {
  id: number;
  tenant_id: number | null;
  template_key: string;
  to_email: string;
  subject: string;
  status: 'QUEUED' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED';
  delivery_mode?: 'SMTP' | 'DEV_LOG';
  attempts: number;
  max_attempts: number;
  next_attempt_at?: string | null;
  last_error: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface EmailHealthData {
  transport: {
    configured: boolean;
    mode: 'SMTP' | 'DEV_LOG';
    host: string | null;
    port: number;
    secure: boolean;
    from: string;
    inline_kick: boolean;
    smtp_ok: boolean;
    error: string | null;
    limitation: string;
  };
  stats: {
    queued: number;
    processing: number;
    sent: number;
    sent_smtp: number;
    sent_dev_log: number;
    failed: number;
  };
  last_success_at: string | null;
  recent_errors: Array<{
    id: number;
    template_key: string;
    to_email: string;
    subject: string;
    attempts: number;
    last_error: string | null;
    created_at: string;
  }>;
}

export interface HrInvitationRow {
  id: number;
  email: string;
  delivery_email: string;
  full_name: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  last_sent_at: string | null;
  resend_count: number;
  created_at: string;
  invite_status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  email_log_id: number | null;
  email_status: 'QUEUED' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED' | null;
  delivery_mode: 'SMTP' | 'DEV_LOG' | null;
  last_error: string | null;
  email_sent_at: string | null;
}

export interface PublicCareersJob {
  id: number;
  job_code: string;
  apply_token?: string | null;
  title: string;
  department_name: string | null;
  designation_title: string | null;
  work_location: string | null;
  employment_type: string;
  experience_min_years: number | null;
  experience_max_years: number | null;
  description: string | null;
  skills: string | null;
  opened_at: string | null;
  application_deadline?: string | null;
  max_applications?: number;
  applications_count?: number;
  applications_closed?: boolean;
  closed_reason?: string | null;
  remaining_openings: number | null;
}

export interface PublicCareersResponse {
  company: {
    name: string;
    slug: string;
    tagline: string | null;
    intro: string | null;
    website: string | null;
    location: string | null;
    logo_path: string | null;
    show_openings_count: boolean;
  };
  jobs: PublicCareersJob[];
}

export interface PublicApplyPortalResponse {
  company: {
    name: string;
    slug: string | null;
    tagline: string | null;
    intro: string | null;
    website: string | null;
    location: string | null;
    logo_path: string | null;
    careers_enabled: boolean;
  };
  job: {
    job_code: string;
    title: string;
    department_name: string | null;
    designation_title: string | null;
    work_location: string | null;
    employment_type: string;
    experience_min_years: number | null;
    experience_max_years: number | null;
    description: string | null;
    skills: string | null;
    opened_at: string | null;
    application_deadline: string | null;
    remaining_openings: number | null;
    max_applications: number;
    applications_count: number;
    remaining_slots: number;
    accepting_applications: boolean;
    applications_closed: boolean;
    closed_reason: 'LIMIT_REACHED' | 'DEADLINE_PASSED' | 'PAUSED' | 'NOT_OPEN' | null;
  };
}

export interface PublicOfferPortalResponse {
  company: {
    name: string;
    website: string | null;
    location: string | null;
  };
  offer: {
    id: number;
    candidate_name: string;
    job_code: string;
    job_title: string;
    department_name: string | null;
    designation_title: string | null;
    offered_ctc: number;
    salary_structure: Record<string, unknown> | null;
    joining_date: string;
    expiry_date: string | null;
    remarks: string | null;
    status: string;
    sent_at: string | null;
    responded_at: string | null;
    decline_reason: string | null;
    is_expired: boolean;
    already_responded: boolean;
    can_respond: boolean;
  };
}

export interface SuperadminAuditRow {
  id: number;
  tenant_id: number | null;
  actor_user_id: number | null;
  actor_role: string | null;
  actor_email: string | null;
  action: string;
  entity: string;
  entity_id: string | number | null;
  old_data: unknown;
  new_data: unknown;
  ip_address: string | null;
  created_at: string;
}

/* ---- Company Admin ---- */

export interface CompanyDashboardData {
  headcount: number;
  on_notice: number;
  pending_approvals: number;
  open_jobs: number;
  active_candidates: number;
  pending_leaves: number;
}

export interface CompanySettingsData {
  tenant_id?: number;
  legal_name: string | null;
  logo_path: string | null;
  letterhead_path: string | null;
  registered_address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  contact_email: string | null;
  contact_phone: string | null;
  website: string | null;
  gst_number: string | null;
  pan_number: string | null;
  tan_number: string | null;
  pf_registration_no: string | null;
  esi_registration_no: string | null;
  timezone: string;
  currency: string;
  financial_year_start_month: number;
  payroll_cutoff_day: number;
  default_notice_period_days: number;
  signatory_name: string | null;
  signatory_title: string | null;
  careers_enabled?: number | boolean;
  careers_tagline?: string | null;
  careers_intro?: string | null;
  careers_show_openings_count?: number | boolean;
}

export interface TenantSubscriptionDetail {
  subscription: SubscriptionInfo | null;
  plan: {
    id: number;
    code: PlanCode;
    name: string;
    price_monthly: number;
    price_yearly: number;
    currency: string;
    max_employees: number | null;
    max_hr_users: number | null;
  } | null;
  features: FeatureEntitlement[];
  invoices: Array<{
    id: number;
    invoice_number: string;
    total_amount: number;
    currency: string;
    status: string;
    period_start: string;
    period_end: string;
    due_date: string | null;
    paid_at: string | null;
  }>;
  usage: { employees: number; hr_users: number };
}

export interface HrUserRow {
  id: number;
  email: string;
  full_name: string;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

export interface HrActivityData {
  window_days: number;
  per_hr: Array<{
    user_id: number;
    full_name: string;
    email: string;
    is_active: number;
    last_login_at: string | null;
    actions: number;
    last_action_at: string | null;
    creates: number;
    updates: number;
    deletes: number;
  }>;
  daily: Array<{ day: string; actions: number }>;
}

export interface HiringTatData {
  per_job: Array<{
    job_id: number;
    job_code: string;
    title: string;
    status: string;
    candidates: number;
    hired: number;
    avg_days_to_hire: number | null;
  }>;
  stage_durations: Array<{ stage: string; avg_hours: number; samples: number }>;
  time_to_fill: { avg_days_to_fill: number | null; closed_jobs: number } | null;
  approval_turnaround: Array<{ request_type: string; decided: number; avg_decision_hours: number | null }>;
}

export interface AuditLogRow {
  id: number;
  action: string;
  entity: string;
  entity_id: string | number | null;
  old_data?: unknown;
  new_data?: unknown;
  actor_user_id: number | null;
  actor_name: string | null;
  actor_role: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface ApprovalRequestRow {
  id: number;
  request_type: string;
  entity: string;
  entity_id: number;
  title: string;
  summary_data: string | Record<string, unknown> | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  requested_at: string;
  sla_due_at: string | null;
  overdue: number;
  decided_at: string | null;
  decision_remarks: string | null;
  requested_by: string;
  decided_by: string | null;
}

/* ---- HR / Employee / Partner ---- */

export interface CandidateRow {
  id: number;
  job_id: number;
  application_ref?: string | null;
  job_title: string;
  job_code?: string;
  department_id?: number | null;
  department_name?: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  current_location?: string | null;
  source: string;
  partner: string | null;
  stage: string;
  stage_changed_at: string;
  skills?: string | null;
  current_company?: string | null;
  current_designation?: string | null;
  total_experience_years?: number | null;
  relevant_experience_years?: number | null;
  highest_qualification?: string | null;
  expected_ctc: number | null;
  screening_score?: number | null;
  matched_keywords_json?: string[] | string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: number;
  employee_id?: number;
  employee_code?: string;
  first_name?: string;
  last_name?: string;
  work_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  check_in_ip?: string | null;
  check_out_ip?: string | null;
  office_location_id?: number | null;
  status: string;
  work_minutes: number | null;
  is_late: number;
  source?: string;
  remarks?: string | null;
}

export interface LeaveBalanceRow {
  id: number;
  leave_type_id: number;
  code: string;
  leave_type: string;
  is_paid: number;
  opening_balance: number;
  accrued: number;
  carried_forward: number;
  adjusted: number;
  used: number;
  available: number;
}

export interface MeetingRow {
  id: number;
  title: string;
  description?: string | null;
  meeting_type: 'ONE_ON_ONE' | 'GROUP';
  start_at: string;
  end_at: string;
  provider: string;
  meeting_link: string | null;
  organizer_user_id?: number;
  organizer_name: string;
  my_rsvp: string | null;
  status: string;
}

export interface WorkGroupRow {
  id: number;
  name: string;
  description: string | null;
  group_type: string;
  lead_employee_id?: number | null;
  lead_name?: string | null;
  acting_manager_hr?: boolean;
  member_count: number;
}

export interface TaskRow {
  id: number;
  group_id: number | null;
  group_name?: string | null;
  title: string;
  description: string | null;
  status: 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED' | 'DONE' | 'BLOCKED';
  progress_percent?: number;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  assignee_employee_id?: number | null;
  assignee_name?: string | null;
  due_date: string | null;
}

export interface PartnerJobRow {
  id: number;
  job_code: string;
  title: string;
  openings: number;
  filled_count: number;
  work_location: string | null;
  employment_type: string;
  commission_type: string;
  commission_value: number;
  my_candidates: number;
}

export interface PartnerCandidateRow {
  id: number;
  job_id: number;
  job_title: string;
  full_name: string;
  email: string;
  phone: string | null;
  stage: string;
  stage_changed_at: string;
  created_at: string;
}
