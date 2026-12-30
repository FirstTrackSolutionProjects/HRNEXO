import { apiClient } from '@/lib/api';
import type { CandidateRow } from '@/types';
import type {
  AllowedIpRow,
  AssetAllocationHistoryRow,
  AssetRow,
  AttendancePolicyRow,
  AttendanceSummaryRow,
  CandidateDetailResponse,
  CareerEventRow,
  CompensationRow,
  DepartmentRow,
  DesignationRow,
  EmployeeDocumentRow,
  EmployeeEducationRow,
  EmployeeFullProfileResponse,
  EmployeePrevEmploymentRow,
  EmployeeRow,
  FnfSettlementRow,
  GeneratedDocumentRow,
  HolidayRow,
  JobRequisitionRow,
  LeaveRequestRow,
  LeaveTypeRow,
  LetterTemplatesResponse,
  MyInterviewRow,
  OfficeLocationRow,
  OnboardingDashboardResponse,
  OnboardingTaskRow,
  PayrollRunRow,
  PayslipRow,
  PendingReturnRow,
  RegularizationRow,
  ReimbursementRow,
  ResignationRow,
} from '@/types/hr';
import type { AttendanceRecord, LeaveBalanceRow } from '@/types';

export const orgApi = {
  departments: () => apiClient.get<DepartmentRow[]>('/org/departments'),
  createDepartment: (b: { name: string; code?: string; description?: string }) =>
    apiClient.post<DepartmentRow>('/org/departments', b),
  updateDepartment: (id: number, b: { name?: string; code?: string; description?: string; is_active?: boolean }) =>
    apiClient.patch<DepartmentRow>(`/org/departments/${id}`, b),
  deleteDepartment: (id: number) => apiClient.delete<{ deleted: boolean }>(`/org/departments/${id}`),
  designations: () => apiClient.get<DesignationRow[]>('/org/designations'),
  createDesignation: (b: { title: string; grade_level?: number; description?: string }) =>
    apiClient.post<DesignationRow>('/org/designations', b),
  updateDesignation: (id: number, b: { title?: string; grade_level?: number; description?: string; is_active?: boolean }) =>
    apiClient.patch<DesignationRow>(`/org/designations/${id}`, b),
  deleteDesignation: (id: number) => apiClient.delete<{ deleted: boolean }>(`/org/designations/${id}`),
};

export const hrEmployeesApi = {
  list: (query?: { page?: number; limit?: number; q?: string; status?: string; department_id?: number }) =>
    apiClient.getPaged<EmployeeRow>('/employees', { query }),
  get: (id: number) => apiClient.get<EmployeeRow>(`/employees/${id}`),
  fullProfile: (id: number) => apiClient.get<EmployeeFullProfileResponse>(`/employees/${id}/full-profile`),
  onboardingDashboard: () => apiClient.get<OnboardingDashboardResponse>('/employees/onboarding/dashboard'),
  create: (body: Record<string, unknown>) =>
    apiClient.post<
      EmployeeRow & {
        invitation?: {
          id: number;
          email_id: number;
          delivery_email: string;
          email_status: string;
          delivery_mode: 'SMTP' | 'DEV_LOG';
          dev_activation_url?: string;
        } | null;
      }
    >('/employees', body),
  invitationStatus: (id: number) =>
    apiClient.get<{
      has_user_account: boolean;
      user_account: { id: number; email: string; is_active: number; last_login_at: string | null } | null;
      delivery_mode: 'SMTP' | 'DEV_LOG';
      invitation: {
        id: number;
        email: string;
        delivery_email: string;
        expires_at: string;
        accepted_at: string | null;
        revoked_at: string | null;
        last_sent_at: string | null;
        resend_count: number;
        invite_status: 'ACCEPTED' | 'PENDING' | 'EXPIRED' | 'REVOKED';
        email_status: string | null;
        delivery_mode: 'SMTP' | 'DEV_LOG';
        last_error: string | null;
        email_sent_at: string | null;
      } | null;
    }>(`/employees/${id}/invitation`),
  resendInvite: (id: number, personal_email?: string) =>
    apiClient.post<{
      id: number;
      email_id: number;
      delivery_email: string;
      email_status: string;
      delivery_mode: 'SMTP' | 'DEV_LOG';
      dev_activation_url?: string;
    }>(`/employees/${id}/resend-invite`, personal_email ? { personal_email } : {}),
  update: (id: number, body: Record<string, unknown>) => apiClient.patch<EmployeeRow>(`/employees/${id}`, body),
  addEducation: (id: number, body: Partial<EmployeeEducationRow>) => apiClient.post<EmployeeEducationRow>(`/employees/${id}/educations`, body),
  deleteEducation: (id: number, eduId: number) => apiClient.delete(`/employees/${id}/educations/${eduId}`),
  addPreviousEmployment: (id: number, body: Partial<EmployeePrevEmploymentRow>) => apiClient.post<EmployeePrevEmploymentRow>(`/employees/${id}/previous-employments`, body),
  deletePreviousEmployment: (id: number, prevId: number) => apiClient.delete(`/employees/${id}/previous-employments/${prevId}`),
  documents: (id: number) => apiClient.get<EmployeeDocumentRow[]>(`/employees/${id}/documents`),
  uploadDocument: (id: number, fd: FormData) => apiClient.upload<EmployeeDocumentRow>(`/employees/${id}/documents`, fd),
  downloadDocument: (id: number, docId: number) => apiClient.download(`/employees/${id}/documents/${docId}/download`),
  verifyDocument: (id: number, docId: number, b: { decision: 'VERIFIED' | 'REJECTED'; remarks?: string }) =>
    apiClient.post<EmployeeDocumentRow>(`/employees/${id}/documents/${docId}/verify`, b),
  verifyOnboarding: (id: number) => apiClient.post<EmployeeFullProfileResponse>(`/employees/${id}/onboarding/verify`),
  careerTimeline: (id: number) => apiClient.get<CareerEventRow[]>(`/employees/${id}/career-timeline`),
  compensation: (id: number) => apiClient.get<CompensationRow[]>(`/employees/${id}/compensation`),
  onboarding: (id: number) => apiClient.get<OnboardingTaskRow[]>(`/employees/${id}/onboarding`),
  addOnboardingTask: (id: number, b: { title: string; category?: string; due_date?: string; description?: string }) =>
    apiClient.post<OnboardingTaskRow>(`/employees/${id}/onboarding`, b),
  updateOnboardingTask: (id: number, taskId: number, status: OnboardingTaskRow['status']) =>
    apiClient.patch<{ updated: boolean }>(`/employees/${id}/onboarding/${taskId}`, { status }),
  move: (id: number, body: Record<string, unknown>) => apiClient.post<EmployeeRow>(`/employees/${id}/move`, body),
  salaryRevision: (id: number, body: Record<string, unknown>) =>
    apiClient.post<{ compensation_id: number; approval_request_id: number; status: string }>(
      `/employees/${id}/salary-revision`,
      body,
    ),
  fileResignation: (id: number, body: { reason_category?: string; reason?: string; requested_last_working_day?: string }) =>
    apiClient.post<ResignationRow>(`/employees/${id}/resignation`, body),
  resignations: (status?: string) =>
    apiClient.get<ResignationRow[]>('/employees/resignations', { query: status ? { status } : undefined }),
  decideResignation: (id: number, body: Record<string, unknown>) =>
    apiClient.post<ResignationRow>(`/employees/resignations/${id}/decide`, body),
  proposeExit: (id: number, body: Record<string, unknown>) =>
    apiClient.post<{ exit_id: number; approval_request_id: number; status: string }>(`/employees/${id}/exit`, body),
  calculateFnf: (id: number, body?: Record<string, unknown>) =>
    apiClient.post<{ settlement: FnfSettlementRow; unreturned_assets: Array<{ asset_tag: string; name: string }> }>(
      `/employees/${id}/fnf/calculate`,
      body ?? {},
    ),
  getFnf: (id: number) => apiClient.get<FnfSettlementRow>(`/employees/${id}/fnf`),
  submitFnf: (id: number) => apiClient.post<{ status: string }>(`/employees/${id}/fnf/submit`),
  approveFnf: (id: number) => apiClient.post<{ status: string }>(`/employees/${id}/fnf/approve`),
  markFnfPaid: (id: number, paid_on?: string) => apiClient.post<{ status: string }>(`/employees/${id}/fnf/mark-paid`, { paid_on }),
};

export const hrRecruitmentApi = {
  jobs: (query?: { page?: number; limit?: number; status?: string; q?: string }) =>
    apiClient.getPaged<JobRequisitionRow>('/recruitment/jobs', { query }),
  jobDetail: (id: number) =>
    apiClient.get<{
      job: JobRequisitionRow;
      partners: Array<{ partner_id: number; company_name: string; commission_type: string; commission_value: number; revoked_at: string | null }>;
      pipeline: Array<{ stage: string; count: number }>;
      candidates?: Array<{ id: number; full_name: string; email: string; stage: string; screening_score?: number | null; created_at: string }>;
    }>(`/recruitment/jobs/${id}`),
  createJob: (b: Record<string, unknown>) => apiClient.post<JobRequisitionRow>('/recruitment/jobs', b),
  updateJob: (id: number, b: Record<string, unknown>) => apiClient.patch<JobRequisitionRow>(`/recruitment/jobs/${id}`, b),
  submitJob: (id: number) => apiClient.post<{ status: string }>(`/recruitment/jobs/${id}/submit`),
  holdJob: (id: number) => apiClient.post<{ status: string }>(`/recruitment/jobs/${id}/hold`),
  resumeJob: (id: number) => apiClient.post<{ status: string }>(`/recruitment/jobs/${id}/resume`),
  closeJob: (id: number) => apiClient.post<{ status: string }>(`/recruitment/jobs/${id}/close`),
  publishJob: (id: number, published: boolean) => apiClient.post<JobRequisitionRow>(`/recruitment/jobs/${id}/publish`, { published }),
  generateApplicationLink: (id: number, regenerate = false) =>
    apiClient.post<{
      id: number;
      job_code: string;
      apply_token: string;
      max_applications: number;
      applications_count: number;
      application_deadline: string | null;
      accepting_applications: number;
    }>(`/recruitment/jobs/${id}/application-link`, { regenerate }),
  updateApplicationSettings: (
    id: number,
    b: { max_applications?: number; application_deadline?: string | null; accepting_applications?: boolean },
  ) => apiClient.patch<JobRequisitionRow>(`/recruitment/jobs/${id}/application-settings`, b),
  careersSettings: () =>
    apiClient.get<{ company_name: string; company_slug: string; careers_enabled: boolean; careers_tagline: string | null; careers_intro: string | null; careers_show_openings_count: boolean }>('/recruitment/careers-settings'),
  updateCareersSettings: (b: { careers_enabled: boolean; careers_tagline?: string | null; careers_intro?: string | null; careers_show_openings_count?: boolean }) =>
    apiClient.put('/recruitment/careers-settings', b),
  hiringPartners: () => apiClient.getPaged<{ id: number; company_name: string; commission_type: string; commission_value: number }>('/partners', { query: { partner_type: 'HIRING', limit: 100 } }),
  assignPartner: (jobId: number, b: { partner_id: number; commission_type?: string; commission_value?: number }) =>
    apiClient.post(`/recruitment/jobs/${jobId}/partners`, b),
  revokePartner: (jobId: number, partnerId: number) =>
    apiClient.delete(`/recruitment/jobs/${jobId}/partners/${partnerId}`),
  candidates: (query?: { page?: number; limit?: number; job_id?: number; department_id?: number; source?: string; stage?: string; stages?: string; min_exp?: number; skill?: string; q?: string }) =>
    apiClient.getPaged<CandidateRow>('/recruitment/candidates', { query }),
  candidateDetail: (id: number) => apiClient.get<CandidateDetailResponse>(`/recruitment/candidates/${id}`),
  addCandidate: (jobId: number, formData: FormData) =>
    apiClient.upload<CandidateRow & { duplicate_other_jobs?: Array<{ id: number; job_code: string; title: string; stage: string }> }>(`/recruitment/jobs/${jobId}/candidates`, formData),
  changeStage: (id: number, b: { to_stage: string; note?: string }) =>
    apiClient.post<CandidateRow>(`/recruitment/candidates/${id}/stage`, b),
  addNote: (id: number, note: string) =>
    apiClient.post<{ id: number; note: string; author: string; created_at: string }>(`/recruitment/candidates/${id}/notes`, { note }),
  screenCandidate: (id: number, b?: FormData | { keywords?: string; move_to_screening?: boolean }) =>
    b instanceof FormData
      ? apiClient.upload<{ screening_score: number; matched_keywords: string[]; missing_keywords: string[] }>(`/recruitment/candidates/${id}/screen`, b)
      : apiClient.post<{ screening_score: number; matched_keywords: string[]; missing_keywords: string[] }>(`/recruitment/candidates/${id}/screen`, b ?? {}),
  downloadResume: (id: number) => apiClient.download(`/recruitment/candidates/${id}/resume`),
  downloadInterviewResume: (interviewId: number) => apiClient.download(`/recruitment/interviews/${interviewId}/resume`),
  sendTestLink: (id: number, b: Record<string, unknown>) => apiClient.post(`/recruitment/candidates/${id}/test-link`, b),
  logTestResult: (id: number, b: Record<string, unknown>) => apiClient.post(`/recruitment/candidates/${id}/test-result`, b),
  scheduleInterview: (id: number, b: Record<string, unknown>) => apiClient.post(`/recruitment/candidates/${id}/interviews`, b),
  updateInterview: (interviewId: number, b: { action: 'RESCHEDULE' | 'CANCEL' | 'NO_SHOW'; scheduled_start?: string; scheduled_end?: string; meeting_link?: string }) =>
    apiClient.patch(`/recruitment/interviews/${interviewId}`, b),
  myInterviews: () => apiClient.get<MyInterviewRow[]>('/recruitment/interviews/mine'),
  submitFeedback: (interviewId: number, b: Record<string, unknown>) => apiClient.post(`/recruitment/interviews/${interviewId}/feedback`, b),
  reopenFeedback: (interviewId: number, feedbackId: number, reason: string) =>
    apiClient.post<{ reopened: boolean }>(`/recruitment/interviews/${interviewId}/feedback/${feedbackId}/reopen`, { reason }),
  createOffer: (id: number, b: Record<string, unknown>) => apiClient.post(`/recruitment/candidates/${id}/offer`, b),
  submitOffer: (offerId: number) => apiClient.post(`/recruitment/offers/${offerId}/submit`),
  sendOffer: (offerId: number) =>
    apiClient.post<{ status: string; dev_offer_response_url?: string }>(`/recruitment/offers/${offerId}/send`),
  resendOffer: (offerId: number) =>
    apiClient.post<{ resent: boolean; dev_offer_response_url?: string }>(`/recruitment/offers/${offerId}/resend`),
  respondOffer: (offerId: number, b: { accepted: boolean; decline_reason?: string }) =>
    apiClient.post(`/recruitment/offers/${offerId}/respond`, b),
  rejectCandidate: (id: number, reason: string) =>
    apiClient.post(`/recruitment/candidates/${id}/reject`, { reason, send_email: true }),
  convertToEmployee: (id: number, b: Record<string, unknown>) =>
    apiClient.post<{
      employee_id: number;
      employee_code: string;
      invitation_id: number | null;
      invite_delivery_email: string | null;
      dev_activation_url?: string;
      stage: string;
    }>(`/recruitment/candidates/${id}/convert-to-employee`, b),
};

export const hrPayrollApi = {
  runs: () => apiClient.get<PayrollRunRow[]>('/payroll/runs'),
  createRun: (b: { year: number; month: number; notes?: string }) => apiClient.post<PayrollRunRow>('/payroll/runs', b),
  runDetail: (id: number) => apiClient.get<{ run: PayrollRunRow; payslips: PayslipRow[] }>(`/payroll/runs/${id}`),
  calculate: (id: number) => apiClient.post<{ employees: number; skipped: Array<{ employee_id: number; reason: string }> }>(`/payroll/runs/${id}/calculate`),
  adjustPayslip: (runId: number, payslipId: number, b: Record<string, number | undefined>) =>
    apiClient.patch<PayslipRow>(`/payroll/runs/${runId}/payslips/${payslipId}`, b),
  submit: (id: number) => apiClient.post<{ status: string; approval_request_id: number }>(`/payroll/runs/${id}/submit`),
  markPaid: (id: number, paid_on?: string) => apiClient.post<{ status: string; note: string }>(`/payroll/runs/${id}/mark-paid`, { paid_on }),
  cancel: (id: number) => apiClient.post<{ status: string }>(`/payroll/runs/${id}/cancel`),
  downloadPayslipPdf: (payslipId: number) => apiClient.download(`/payroll/payslips/${payslipId}/pdf`),
};

export const hrAttendanceApi = {
  records: (query: { from: string; to: string; employee_id?: number; status?: string; page?: number; limit?: number }) =>
    apiClient.getPaged<AttendanceRecord>('/attendance', { query }),
  summary: (year: number, month: number) => apiClient.get<AttendanceSummaryRow[]>('/attendance/summary', { query: { year, month } }),
  manualEntry: (b: Record<string, unknown>) => apiClient.post('/attendance/manual', b),
  regularizations: (status = 'PENDING') => apiClient.get<RegularizationRow[]>('/attendance/regularizations', { query: { status } }),
  decideRegularization: (id: number, b: { decision: 'APPROVED' | 'REJECTED'; remarks?: string }) =>
    apiClient.post(`/attendance/regularizations/${id}/decide`, b),
  policy: () => apiClient.get<AttendancePolicyRow>('/attendance/policy'),
  updatePolicy: (b: Record<string, unknown>) => apiClient.put<AttendancePolicyRow>('/attendance/policy', b),
  locations: () => apiClient.get<OfficeLocationRow[]>('/attendance/locations'),
  addLocation: (b: { name: string; latitude: number; longitude: number; radius_meters: number }) =>
    apiClient.post<OfficeLocationRow>('/attendance/locations', b),
  deleteLocation: (id: number) => apiClient.delete(`/attendance/locations/${id}`),
  allowedIps: () => apiClient.get<AllowedIpRow[]>('/attendance/allowed-ips'),
  addAllowedIp: (b: { cidr: string; label?: string }) => apiClient.post<AllowedIpRow>('/attendance/allowed-ips', b),
  deleteAllowedIp: (id: number) => apiClient.delete(`/attendance/allowed-ips/${id}`),
};

export const hrLeavesApi = {
  types: () => apiClient.get<LeaveTypeRow[]>('/leaves/types'),
  createType: (b: Record<string, unknown>) => apiClient.post<LeaveTypeRow>('/leaves/types', b),
  updateType: (id: number, b: Record<string, unknown>) => apiClient.patch<LeaveTypeRow>(`/leaves/types/${id}`, b),
  employeeBalances: (employeeId: number, year?: number) =>
    apiClient.get<LeaveBalanceRow[]>(`/leaves/balances/employee/${employeeId}`, { query: year ? { year } : undefined }),
  adjustBalance: (b: { employee_id: number; leave_type_id: number; year: number; days: number; reason: string }) =>
    apiClient.post<LeaveBalanceRow[]>('/leaves/balances/adjust', b),
  initBalances: (year: number) => apiClient.post<{ year: number; created: number }>('/leaves/balances/init', { year }),
  requests: (query?: { status?: string; from?: string; to?: string; page?: number; limit?: number }) =>
    apiClient.getPaged<LeaveRequestRow>('/leaves/requests', { query }),
  decideRequest: (id: number, b: { decision: 'APPROVED' | 'REJECTED'; remarks?: string }) =>
    apiClient.post(`/leaves/requests/${id}/decide`, b),
  holidays: (year?: number) => apiClient.get<HolidayRow[]>('/leaves/holidays', { query: year ? { year } : undefined }),
  createHoliday: (b: { holiday_date: string; name: string; is_optional: boolean }) =>
    apiClient.post<HolidayRow>('/leaves/holidays', b),
  deleteHoliday: (id: number) => apiClient.delete(`/leaves/holidays/${id}`),
};

export const hrReimbursementsApi = {
  list: (query?: { status?: string; page?: number; limit?: number }) =>
    apiClient.getPaged<ReimbursementRow>('/reimbursements', { query }),
  decide: (id: number, b: { decision: 'APPROVED' | 'REJECTED'; remarks?: string }) =>
    apiClient.post(`/reimbursements/${id}/decide`, b),
  markPaid: (id: number, b: { paid_on?: string; payment_reference?: string }) =>
    apiClient.post(`/reimbursements/${id}/mark-paid`, b),
  downloadReceipt: (id: number) => apiClient.download(`/reimbursements/${id}/receipt`),
};

export const hrAssetsApi = {
  list: (query?: { page?: number; limit?: number; status?: string; category?: string; q?: string }) =>
    apiClient.getPaged<AssetRow>('/assets', { query }),
  get: (id: number) => apiClient.get<{ asset: AssetRow; history: AssetAllocationHistoryRow[] }>(`/assets/${id}`),
  pendingReturns: () => apiClient.get<PendingReturnRow[]>('/assets/pending-returns'),
  create: (b: Record<string, unknown>) => apiClient.post<AssetRow>('/assets', b),
  update: (id: number, b: Record<string, unknown>) => apiClient.patch<AssetRow>(`/assets/${id}`, b),
  allocate: (id: number, b: { employee_id: number; allocated_on?: string; expected_return_on?: string; remarks?: string }) =>
    apiClient.post(`/assets/${id}/allocate`, b),
  employeeAllocations: (employeeId: number) => apiClient.get<AssetAllocationHistoryRow[]>(`/assets/employee/${employeeId}`),
  returnAllocation: (allocId: number, b: { return_condition: string; recovery_amount: number; remarks?: string }) =>
    apiClient.post(`/assets/allocations/${allocId}/return`, b),
};

export const hrDocumentsApi = {
  list: (query?: { employee_id?: number; doc_type?: string }) =>
    apiClient.get<GeneratedDocumentRow[]>('/documents', { query }),
  generate: (b: { doc_type: string; employee_id?: number; offer_id?: number; extra?: Record<string, string>; send_email: boolean }) =>
    apiClient.post<GeneratedDocumentRow & { email_warning?: string }>('/documents/generate', b),
  resend: (id: number) => apiClient.post<{ id: number; email_id: number; to: string; status: string }>(`/documents/${id}/resend`),
  download: (id: number) => apiClient.download(`/documents/${id}/download`),
  templates: () => apiClient.get<LetterTemplatesResponse>('/documents/templates/list'),
  saveTemplate: (b: { doc_type: string; name: string; subject?: string; body: string; is_default: boolean }) =>
    apiClient.put('/documents/templates', b),
};
