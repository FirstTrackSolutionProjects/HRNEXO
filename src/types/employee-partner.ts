export interface MyPayslipRow {
  id: number;
  period_year: number;
  period_month: number;
  working_days: number;
  paid_days: number;
  lop_days: number;
  gross_earnings: number;
  total_deductions: number;
  reimbursements_amount: number;
  net_pay: number;
}

export interface MyDocumentRow {
  id: number;
  doc_type: string;
  title: string;
  created_at: string;
}

export interface MyAssetRow {
  asset_tag: string;
  name: string;
  category: string;
  serial_no: string | null;
  allocated_on: string;
  expected_return_on: string | null;
  returned_on: string | null;
}

export interface MyResignationRow {
  id: number;
  applied_on: string;
  reason_category: string;
  reason: string | null;
  requested_last_working_day: string;
  approved_last_working_day: string | null;
  last_working_day: string;
  notice_period_days: number;
  notice_days_remaining: number | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'COMPLETED';
  hr_remarks: string | null;
  manager_remarks: string | null;
}

export interface MyReimbursementRow {
  id: number;
  category: string;
  title: string;
  amount: number;
  expense_date: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
  decision_remarks: string | null;
  paid_on: string | null;
  created_at: string;
}

export interface GroupMemberRow {
  employee_id: number;
  member_role: 'LEAD' | 'MEMBER';
  first_name: string;
  last_name: string;
  employee_code: string;
  work_email: string;
}

export interface TaskCommentRow {
  id: number;
  task_id: number;
  author_employee_id: number | null;
  author: string;
  body: string;
  created_at: string;
}

export interface StandupsDayResponse {
  date: string;
  posted: Array<{
    id: number;
    employee_id: number;
    employee_name: string;
    yesterday: string | null;
    today: string | null;
    blockers: string | null;
  }>;
  not_posted: Array<{
    employee_id: number;
    employee_name: string;
  }>;
}

export interface MeetingDetailResponse {
  meeting: {
    id: number;
    title: string;
    description: string | null;
    meeting_type: 'ONE_ON_ONE' | 'GROUP';
    start_at: string;
    end_at: string;
    provider: string;
    meeting_link: string | null;
    organizer_user_id: number;
    status: string;
  };
  participants: Array<{
    user_id: number;
    rsvp: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'TENTATIVE';
    responded_at: string | null;
    full_name: string;
    email: string;
  }>;
}

/* ---- Partners (HR Side & Siloed Portal) ---- */

export interface PartnerRow {
  id: number;
  user_id: number | null;
  partner_type: 'HIRING' | 'COMPLIANCE_CA';
  company_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  gst_number: string | null;
  pan_number: string | null;
  commission_type: 'PERCENT_OF_CTC' | 'FIXED';
  commission_value: number;
  payment_terms_days: number;
  status: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';
  created_at: string;
}

export interface HrPartnerInvoiceRow {
  id: number;
  invoice_no: string;
  invoice_date: string;
  amount: number;
  tax_amount: number;
  total_amount: number;
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID';
  remarks: string | null;
  paid_on: string | null;
  partner: string;
  job_title: string | null;
  candidate_name: string | null;
}

export interface StatutorySummaryRow {
  id: number;
  summary_type: 'PF' | 'ESI' | 'TDS';
  period_year: number;
  period_month: number;
  employee_count: number;
  total_wages: number;
  employee_contribution: number;
  employer_contribution: number;
  tax_deducted: number;
  status: string;
  generated_at: string;
  receipts?: number;
  my_receipts?: number;
}

export interface PortalInvoiceRow {
  id: number;
  invoice_no: string;
  invoice_date: string;
  amount: number;
  tax_amount: number;
  total_amount: number;
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID';
  remarks: string | null;
  paid_on: string | null;
  payment_reference: string | null;
}

export interface PortalCandidateDetail {
  id: number;
  job_id: number;
  job_title: string;
  full_name: string;
  email: string;
  phone: string | null;
  stage: string;
  stage_changed_at: string;
  timeline: Array<{ stage: string; changed_at: string }>;
}

export interface MeetingColleague {
  user_id: number;
  full_name: string;
  email: string;
  role: string;
  employee_id: number | null;
  employee_code: string | null;
}

export interface ComplianceReceiptRow {
  id: number;
  summary_id: number;
  partner_id: number;
  reference_no: string | null;
  filed_on: string | null;
  remarks: string | null;
  created_at: string;
  summary_type: 'PF' | 'ESI' | 'TDS';
  period_year: number;
  period_month: number;
  partner_name: string;
}

export interface MyStandupHistoryRow {
  id: number;
  group_id: number;
  group_name: string;
  standup_date: string;
  yesterday: string | null;
  today: string | null;
  blockers: string | null;
}
