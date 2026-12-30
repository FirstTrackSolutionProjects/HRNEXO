export interface DepartmentRow {
  id: number;
  tenant_id: number;
  name: string;
  code: string | null;
  description: string | null;
  is_active: number;
}

export interface DesignationRow {
  id: number;
  tenant_id: number;
  title: string;
  grade_level: number;
  description: string | null;
  is_active: number;
}

export interface EmployeeRow {
  id: number;
  user_id?: number | null;
  source_candidate_id?: number | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  full_legal_name?: string | null;
  work_email: string;
  personal_email?: string | null;
  phone: string | null;
  photo_path?: string | null;
  date_of_birth?: string | null;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'UNDISCLOSED';
  address_line?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string;
  same_as_current_address?: number | boolean;
  permanent_address_line?: string | null;
  permanent_city?: string | null;
  permanent_state?: string | null;
  permanent_postal_code?: string | null;
  permanent_country?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_relation?: string | null;
  emergency_contact_phone?: string | null;
  status: 'ONBOARDING' | 'ACTIVE' | 'ON_NOTICE' | 'RESIGNED' | 'TERMINATED' | 'LAID_OFF';
  date_of_joining: string;
  probation_end_date?: string | null;
  confirmation_date?: string | null;
  date_of_exit?: string | null;
  employment_type?: string;
  work_location?: string | null;
  shift_name?: string | null;
  notice_period_days?: number;
  department_id: number | null;
  designation_id: number | null;
  reporting_manager_id: number | null;
  department_name: string | null;
  designation_title: string | null;
  manager_name?: string | null;
  bank_account_holder?: string | null;
  bank_account_no?: string | null;
  bank_name?: string | null;
  ifsc_code?: string | null;
  pan_number?: string | null;
  aadhaar_number?: string | null;
  alt_id_type?: string | null;
  alt_id_number?: string | null;
  tax_regime?: 'NEW' | 'OLD';
  tax_declaration_json?: Record<string, unknown> | null;
  investment_declaration_json?: Record<string, unknown> | null;
  uan_number?: string | null;
  previous_pf_number?: string | null;
  previous_pf_exit_date?: string | null;
  epf_applicable?: number | boolean;
  epf_form11_submitted?: number | boolean;
  epf_nominee_json?: Record<string, unknown> | null;
  esic_applicable?: number | boolean;
  esic_number?: string | null;
  esic_form1_submitted?: number | boolean;
  gratuity_applicable?: number | boolean;
  gratuity_nominee_json?: Record<string, unknown> | null;
  pt_applicable?: number | boolean;
  pt_state?: string | null;
  consents_json?: Record<string, unknown> | null;
  onboarding_submitted_at?: string | null;
  onboarding_verified_at?: string | null;
  // Self-service masked fields
  pan_masked?: string | null;
  aadhaar_masked?: string | null;
  alt_id_masked?: string | null;
  bank_account_masked?: string | null;
  ifsc_masked?: string | null;
  uan_masked?: string | null;
  has_pan?: boolean;
  has_aadhaar?: boolean;
  has_alt_id?: boolean;
  has_bank_account?: boolean;
  has_uan?: boolean;
}

export interface EmployeeEducationRow {
  id: number;
  qualification: string;
  institution: string;
  board_or_university: string | null;
  passing_year: number | null;
  grade_or_percentage: string | null;
}

export interface EmployeePrevEmploymentRow {
  id: number;
  company_name: string;
  designation: string | null;
  start_date: string | null;
  end_date: string | null;
  last_ctc: number | null;
  reason_for_leaving: string | null;
}

export interface EmployeeDocumentRow {
  id: number;
  doc_type: string;
  category: string;
  title: string;
  file_original_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  status: 'MISSING' | 'PENDING' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED';
  remarks: string | null;
  version: number;
  uploaded_at: string | null;
  verified_at: string | null;
  uploaded_by?: string | null;
  verified_by?: string | null;
}

export interface OnboardingProgressSummary {
  profile_percent: number;
  missing_sections: string[];
  uploaded_docs: number;
  verified_docs: number;
  rejected_docs: number;
  pending_verification_docs: number;
  missing_required_docs: string[];
  completed_tasks: number;
  total_tasks: number;
  overall_percent: number;
}

export interface EmployeeFullProfileResponse {
  employee: EmployeeRow;
  educations: EmployeeEducationRow[];
  previous_employments: EmployeePrevEmploymentRow[];
  documents: EmployeeDocumentRow[];
  onboarding_tasks: OnboardingTaskRow[];
  compensation: CompensationRow[];
  progress: OnboardingProgressSummary;
}

export interface OnboardingDashboardResponse {
  summary: {
    onboarding_count: number;
    submitted_count: number;
    pending_verification_docs: number;
    average_progress: number;
  };
  employees: Array<{
    id: number;
    employee_code: string;
    first_name: string;
    last_name: string;
    work_email: string;
    department_name: string | null;
    designation_title: string | null;
    status: string;
    date_of_joining: string;
    onboarding_submitted_at: string | null;
    onboarding_verified_at: string | null;
    progress: OnboardingProgressSummary;
  }>;
}

export interface CompensationRow {
  id: number;
  effective_from: string;
  effective_to: string | null;
  basic_salary: number;
  hra: number;
  special_allowance: number;
  other_allowances: number;
  employer_pf: number;
  ctc_annual: number;
  revision_type: string;
  revision_percent: number | null;
  reason: string | null;
  status: string;
}

export interface OnboardingTaskRow {
  id: number;
  title: string;
  category: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED';
  due_date: string | null;
  completed_at: string | null;
}

export interface CareerEventRow {
  id: number;
  event_type: string;
  effective_date: string;
  remarks: string | null;
  from_department: string | null;
  to_department: string | null;
  from_designation: string | null;
  to_designation: string | null;
  from_manager: string | null;
  to_manager: string | null;
  from_location: string | null;
  to_location: string | null;
  ctc_annual?: number | null;
  revision_percent?: number | null;
}

export interface ResignationRow {
  id: number;
  employee_id: number;
  first_name: string;
  last_name: string;
  employee_code: string;
  applied_on: string;
  reason_category: string;
  reason: string | null;
  requested_last_working_day: string;
  approved_last_working_day: string | null;
  last_working_day: string;
  notice_period_days: number;
  notice_days_remaining: number | null;
  notice_waived: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'COMPLETED';
  manager_remarks: string | null;
  hr_remarks: string | null;
}

export interface FnfSettlementRow {
  id: number;
  employee_id: number;
  last_working_day: string;
  pending_salary_days: number;
  pending_salary_amount: number;
  leave_encashment_days: number;
  leave_encashment_amount: number;
  bonus_amount: number;
  gratuity_amount: number;
  other_earnings: number;
  notice_recovery_amount: number;
  asset_recovery_amount: number;
  advance_recovery_amount: number;
  tax_deduction: number;
  other_deductions: number;
  gross_payable: number;
  total_deductions: number;
  net_payable: number;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PAID';
  remarks: string | null;
  paid_on: string | null;
}

export interface JobRequisitionRow {
  id: number;
  job_code: string;
  title: string;
  department_id: number | null;
  department_name?: string | null;
  designation_id: number | null;
  openings: number;
  filled_count: number;
  max_applications?: number;
  applications_count?: number;
  application_deadline?: string | null;
  apply_token?: string | null;
  accepting_applications?: number | boolean;
  work_location: string | null;
  employment_type: string;
  budget_min: number | null;
  budget_max: number | null;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'OPEN' | 'ON_HOLD' | 'FILLED' | 'CLOSED' | 'CANCELLED';
  is_published?: number | boolean;
  published_at?: string | null;
  designation_title?: string | null;
  requested_by_name?: string | null;
  candidate_count?: number;
  target_close_date: string | null;
  created_at: string;
}

export interface CandidateDetailResponse {
  candidate: {
    id: number;
    job_id: number;
    application_ref?: string | null;
    job_title: string;
    job_code: string;
    department_name?: string | null;
    job_skills?: string | null;
    job_description?: string | null;
    full_name: string;
    email: string;
    phone: string | null;
    current_location?: string | null;
    source: string;
    partner: string | null;
    stage: string;
    skills?: string | null;
    resume_text?: string | null;
    screening_score?: number | null;
    matched_keywords_json?: string[] | string | null;
    current_company: string | null;
    current_designation?: string | null;
    total_experience_years: number | null;
    relevant_experience_years?: number | null;
    highest_qualification?: string | null;
    college_university?: string | null;
    current_ctc: number | null;
    expected_ctc: number | null;
    notice_period_days: number | null;
    resume_path: string | null;
    resume_original_name: string | null;
    cover_letter?: string | null;
    consent_accepted?: number | boolean;
    rejection_reason: string | null;
    remarks?: string | null;
    hired_employee_id: number | null;
    created_at?: string;
  };
  tests: Array<{
    id: number;
    test_name: string;
    provider: string | null;
    test_link: string;
    instructions?: string | null;
    duration_minutes?: number | null;
    link_expires_at?: string | null;
    score: number | null;
    max_score: number | null;
    result_status: string;
    pass_fail?: 'PASS' | 'FAIL' | null;
    remarks: string | null;
  }>;
  interviews: Array<{
    id: number;
    round_no: number;
    round_name: string | null;
    scheduled_start: string;
    scheduled_end: string;
    interview_mode: string;
    meeting_link: string | null;
    location: string | null;
    instructions?: string | null;
    status: string;
    panel: string | null;
  }>;
  feedback: Array<{
    id: number;
    round_no: number;
    interviewer: string;
    overall_rating: number;
    recommendation: string;
    decision_recommendation?: 'SELECT' | 'REJECT' | 'FURTHER_ROUND' | null;
    pass_fail?: 'PASS' | 'FAIL' | null;
    strengths: string | null;
    concerns: string | null;
    comments: string | null;
    is_locked?: number | boolean;
    reopen_reason?: string | null;
    reopened_at?: string | null;
  }>;
  history: Array<{
    id: number;
    from_stage: string | null;
    to_stage: string;
    changed_at: string;
    changed_by?: string | null;
    note: string | null;
  }>;
  offers: Array<{
    id: number;
    offered_ctc: number;
    salary_structure_json?: Record<string, number> | string | null;
    joining_date: string;
    expiry_date: string | null;
    department_name?: string | null;
    designation_title?: string | null;
    manager_name?: string | null;
    remarks?: string | null;
    status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'REJECTED' | 'EXPIRED' | 'WITHDRAWN';
    sent_at?: string | null;
    responded_at?: string | null;
    decline_reason: string | null;
  }>;
  notes?: Array<{
    id: number;
    note: string;
    author: string;
    created_at: string;
  }>;
  screening?: {
    score: number;
    matchedKeywords: string[];
    missingKeywords: string[];
  };
}

export interface PayrollRunRow {
  id: number;
  period_year: number;
  period_month: number;
  status: 'DRAFT' | 'CALCULATED' | 'PENDING_SIGNOFF' | 'APPROVED' | 'PAID' | 'CANCELLED';
  working_days: number;
  employee_count: number;
  total_gross: number;
  total_deductions: number;
  total_net: number;
  notes: string | null;
  paid_on: string | null;
  signed_off_at: string | null;
}

export interface PayslipRow {
  id: number;
  employee_id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  working_days: number;
  paid_days: number;
  lop_days: number;
  basic: number;
  hra: number;
  special_allowance: number;
  other_earnings: number;
  reimbursements_amount: number;
  gross_earnings: number;
  pf_employee: number;
  esi_employee: number;
  professional_tax: number;
  tds: number;
  other_deductions: number;
  total_deductions: number;
  net_pay: number;
  pdf_path: string | null;
}

export interface AttendancePolicyRow {
  id: number;
  name: string;
  shift_start: string;
  shift_end: string;
  grace_minutes: number;
  half_day_min_minutes: number;
  full_day_min_minutes: number;
  weekly_off_days: string;
  ip_restriction_enabled: number;
  geo_restriction_enabled: number;
}

export interface AttendanceSummaryRow {
  employee_id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  present: number;
  half_days: number;
  absent: number;
  on_leave: number;
  late_marks: number;
  work_minutes: number;
}

export interface RegularizationRow {
  id: number;
  employee_id: number;
  first_name: string;
  last_name: string;
  employee_code: string;
  work_date: string;
  requested_check_in: string | null;
  requested_check_out: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reporting_manager_id?: number | null;
  hr_acting_manager?: boolean;
}

export interface OfficeLocationRow {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  is_active: number;
}

export interface AllowedIpRow {
  id: number;
  cidr: string;
  label: string | null;
  is_active: number;
}

export interface LeaveTypeRow {
  id: number;
  code: string;
  name: string;
  is_paid: number;
  annual_quota: number;
  accrual_type: 'YEARLY' | 'MONTHLY';
  carry_forward_allowed: number;
  max_carry_forward: number;
  requires_approval: number;
  min_notice_days: number;
  max_consecutive_days: number | null;
  applicable_gender: 'ALL' | 'MALE' | 'FEMALE';
  is_active: number;
}

export interface LeaveRequestRow {
  id: number;
  employee_id: number;
  first_name: string;
  last_name: string;
  employee_code: string;
  leave_type: string;
  from_date: string;
  to_date: string;
  days: number;
  is_half_day: number;
  reason: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reporting_manager_id?: number | null;
  hr_acting_manager?: boolean;
}

export interface HolidayRow {
  id: number;
  holiday_date: string;
  name: string;
  is_optional: number;
}

export interface ReimbursementRow {
  id: number;
  employee_id: number;
  first_name: string;
  last_name: string;
  employee_code: string;
  category: string;
  title: string;
  amount: number;
  expense_date: string;
  description: string | null;
  receipt_path: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
  paid_on: string | null;
}

export interface AssetRow {
  id: number;
  asset_tag: string;
  category: string;
  name: string;
  brand: string | null;
  model: string | null;
  serial_no: string | null;
  status: 'AVAILABLE' | 'ALLOCATED' | 'UNDER_REPAIR' | 'RETIRED' | 'LOST';
  assigned_to: string | null;
  purchase_cost: number | null;
}

export interface PendingReturnRow {
  employee_id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  status: string;
  date_of_exit: string | null;
  asset_id: number;
  asset_tag: string;
  asset_name: string;
  allocation_id: number;
  allocated_on: string;
}

export interface GeneratedDocumentRow {
  id: number;
  doc_type: string;
  title: string;
  employee_id: number | null;
  candidate_id: number | null;
  offer_id: number | null;
  file_size_bytes: number | null;
  emailed_at: string | null;
  created_at: string;
}

export interface LetterTemplatesResponse {
  custom: Array<{
    id: number;
    doc_type: string;
    name: string;
    subject: string | null;
    body: string;
    is_default: number;
  }>;
  defaults: Record<string, string>;
}

export interface MyInterviewRow {
  id: number;
  round_no: number;
  round_name: string | null;
  scheduled_start: string;
  scheduled_end: string;
  interview_mode: string;
  meeting_link: string | null;
  location?: string | null;
  instructions?: string | null;
  status: string;
  candidate_id?: number;
  candidate_name: string;
  candidate_email?: string | null;
  candidate_skills?: string | null;
  total_experience_years?: number | null;
  current_company?: string | null;
  current_designation?: string | null;
  resume_original_name?: string | null;
  screening_score?: number | null;
  job_code?: string;
  job_title: string;
  job_skills?: string | null;
  job_description?: string | null;
  feedback_submitted: number;
  my_overall_rating?: number | null;
  my_technical_rating?: number | null;
  my_communication_rating?: number | null;
  my_problem_solving_rating?: number | null;
  my_culture_fit_rating?: number | null;
  my_recommendation?: string | null;
  my_decision_recommendation?: 'SELECT' | 'REJECT' | 'FURTHER_ROUND' | null;
  my_pass_fail?: 'PASS' | 'FAIL' | null;
  my_strengths?: string | null;
  my_concerns?: string | null;
  my_comments?: string | null;
  my_feedback_locked?: number | boolean;
  my_reopen_reason?: string | null;
}

export interface AssetAllocationHistoryRow {
  id: number;
  asset_id: number;
  employee_id: number;
  employee_name?: string;
  asset_tag?: string;
  name?: string;
  category?: string;
  serial_no?: string | null;
  allocated_on: string;
  expected_return_on: string | null;
  returned_on: string | null;
  return_condition: string | null;
  recovery_amount: number;
  remarks: string | null;
}
