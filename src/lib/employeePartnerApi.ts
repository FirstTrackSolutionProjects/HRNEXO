import { apiClient, type TaskBoardStatus } from '@/lib/api';
import type {
  AttendanceRecord,
  LeaveBalanceRow,
  MeetingRow,
  TaskRow,
  WorkGroupRow,
} from '@/types';
import type {
  ComplianceReceiptRow,
  GroupMemberRow,
  HrPartnerInvoiceRow,
  MeetingColleague,
  MeetingDetailResponse,
  MyAssetRow,
  MyDocumentRow,
  MyPayslipRow,
  MyReimbursementRow,
  MyResignationRow,
  MyStandupHistoryRow,
  PartnerRow,
  PortalCandidateDetail,
  PortalInvoiceRow,
  StandupsDayResponse,
  StatutorySummaryRow,
  TaskCommentRow,
} from '@/types/employee-partner';
import type {
  AttendancePolicyRow,
  CareerEventRow,
  EmployeeDocumentRow,
  EmployeeEducationRow,
  EmployeeFullProfileResponse,
  EmployeePrevEmploymentRow,
  HolidayRow,
  LeaveRequestRow,
  LeaveTypeRow,
  RegularizationRow,
  ResignationRow,
} from '@/types/hr';

export const essApi = {
  // Attendance
  todayAttendance: () => apiClient.get<AttendanceRecord | null>('/attendance/today'),
  attendancePolicy: () => apiClient.get<AttendancePolicyRow>('/attendance/policy'),
  myAttendance: (from: string, to: string) =>
    apiClient.get<AttendanceRecord[]>('/attendance/me', { query: { from, to } }),
  checkIn: (coords?: { lat?: number; lng?: number }) =>
    apiClient.post<AttendanceRecord>('/attendance/check-in', coords ?? {}),
  checkOut: (coords?: { lat?: number; lng?: number }) =>
    apiClient.post<AttendanceRecord>('/attendance/check-out', coords ?? {}),
  requestRegularization: (b: {
    work_date: string;
    requested_check_in?: string;
    requested_check_out?: string;
    reason: string;
  }) => apiClient.post<RegularizationRow>('/attendance/regularizations', b),
  myRegularizations: () => apiClient.get<RegularizationRow[]>('/attendance/regularizations/me'),

  // Leaves & Holidays
  leaveTypes: () => apiClient.get<LeaveTypeRow[]>('/leaves/types'),
  myLeaveBalances: () => apiClient.get<LeaveBalanceRow[]>('/leaves/balances/me'),
  myLeaveRequests: () => apiClient.get<Array<LeaveRequestRow & { code: string }>>('/leaves/requests/me'),
  applyLeave: (b: {
    leave_type_id: number;
    from_date: string;
    to_date: string;
    is_half_day: boolean;
    half_day_session?: 'FIRST' | 'SECOND';
    reason?: string;
  }) => apiClient.post<LeaveRequestRow>('/leaves/requests', b),
  cancelLeave: (id: number) => apiClient.post<{ status: string }>(`/leaves/requests/${id}/cancel`),
  holidays: (year?: number) => apiClient.get<HolidayRow[]>('/leaves/holidays', { query: year ? { year } : undefined }),

  // Reimbursements
  myReimbursements: () => apiClient.get<MyReimbursementRow[]>('/reimbursements/me'),
  submitReimbursement: (fd: FormData) => apiClient.upload<MyReimbursementRow>('/reimbursements', fd),

  // Payslips, Letters, Assets, Career & Resignation
  myPayslips: () => apiClient.get<MyPayslipRow[]>('/payroll/me/payslips'),
  downloadPayslipPdf: (id: number) => apiClient.download(`/payroll/payslips/${id}/pdf`),
  myDocuments: () => apiClient.get<MyDocumentRow[]>('/documents/me'),
  downloadMyDocument: (id: number) => apiClient.download(`/documents/me/${id}/download`),
  myAssets: () => apiClient.get<MyAssetRow[]>('/employees/me/assets'),
  myCareerTimeline: () => apiClient.get<CareerEventRow[]>('/employees/me/career-timeline'),
  myResignation: () => apiClient.get<MyResignationRow | null>('/employees/me/resignation'),
  applyResignation: (b: { reason_category: string; reason?: string; requested_last_working_day?: string }) =>
    apiClient.post<MyResignationRow>('/employees/me/resignation', b),
  withdrawResignation: (id: number) => apiClient.post<{ withdrawn: boolean }>(`/employees/me/resignation/${id}/withdraw`),
  myOnboarding: () => apiClient.get<EmployeeFullProfileResponse>('/employees/me/onboarding'),
  updateMyOnboarding: (b: Record<string, unknown>) => apiClient.patch<EmployeeFullProfileResponse>('/employees/me/onboarding', b),
  submitMyOnboarding: () => apiClient.post<EmployeeFullProfileResponse>('/employees/me/onboarding/submit'),
  addMyEducation: (b: Partial<EmployeeEducationRow>) => apiClient.post<EmployeeEducationRow>('/employees/me/educations', b),
  deleteMyEducation: (eduId: number) => apiClient.delete(`/employees/me/educations/${eduId}`),
  addMyPreviousEmployment: (b: Partial<EmployeePrevEmploymentRow>) => apiClient.post<EmployeePrevEmploymentRow>('/employees/me/previous-employments', b),
  deleteMyPreviousEmployment: (prevId: number) => apiClient.delete(`/employees/me/previous-employments/${prevId}`),
  uploadMyDocument: (fd: FormData) => apiClient.upload<EmployeeDocumentRow>('/employees/me/documents', fd),
  downloadMyUploadedDocument: (docId: number) => apiClient.download(`/employees/me/documents/${docId}/download`),

  // Manager approvals
  teamLeaveRequests: (status = 'PENDING') => apiClient.getPaged<LeaveRequestRow>('/leaves/requests', { query: { status, limit: 50 } }),
  decideTeamLeave: (id: number, decision: 'APPROVED' | 'REJECTED', remarks?: string) =>
    apiClient.post(`/leaves/requests/${id}/decide`, { decision, remarks }),
  teamRegularizations: (status = 'PENDING') =>
    apiClient.get<RegularizationRow[]>('/attendance/regularizations', { query: { status } }),
  decideTeamRegularization: (id: number, decision: 'APPROVED' | 'REJECTED', remarks?: string) =>
    apiClient.post(`/attendance/regularizations/${id}/decide`, { decision, remarks }),
  teamResignations: () => apiClient.get<ResignationRow[]>('/employees/team/resignations'),
  addManagerResignationRemarks: (id: number, remarks: string) =>
    apiClient.post<ResignationRow>(`/employees/resignations/${id}/manager-remarks`, { remarks }),
};

export const squadsApi = {
  groups: () => apiClient.get<WorkGroupRow[]>('/groups'),
  createGroup: (b: { name: string; description?: string; group_type: 'TEAM' | 'PROJECT' | 'DEPARTMENT'; lead_employee_id?: number; member_employee_ids?: number[] }) =>
    apiClient.post<WorkGroupRow>('/groups', b),
  updateGroup: (id: number, b: { name?: string; description?: string; lead_employee_id?: number | null; is_active?: boolean }) =>
    apiClient.patch<WorkGroupRow>(`/groups/${id}`, b),
  groupDetail: (id: number) => apiClient.get<{ group: WorkGroupRow; members: GroupMemberRow[]; my_role: string | null }>(`/groups/${id}`),
  addMember: (groupId: number, b: { employee_id: number; member_role: 'LEAD' | 'MEMBER' }) =>
    apiClient.post<{ added: boolean }>(`/groups/${groupId}/members`, b),
  removeMember: (groupId: number, employeeId: number) =>
    apiClient.delete<{ removed: boolean }>(`/groups/${groupId}/members/${employeeId}`),
  board: (groupId: number) =>
    apiClient.get<Record<TaskBoardStatus, TaskRow[]>>(`/groups/${groupId}/board`),
  myTasks: () => apiClient.get<TaskRow[]>('/groups/tasks/me'),
  createTask: (groupId: number, b: { title: string; description?: string; priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'; assignee_employee_id?: number | null; due_date?: string | null; progress_percent?: number }) =>
    apiClient.post<TaskRow>(`/groups/${groupId}/tasks`, b),
  updateTask: (taskId: number, b: { title?: string; description?: string; priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'; assignee_employee_id?: number | null; due_date?: string | null; progress_percent?: number }) =>
    apiClient.patch<TaskRow>(`/groups/tasks/${taskId}`, b),
  moveTask: (taskId: number, status: TaskBoardStatus, progress_percent?: number) =>
    apiClient.post<TaskRow>(`/groups/tasks/${taskId}/move`, { status, ...(progress_percent !== undefined ? { progress_percent } : {}) }),
  deleteTask: (taskId: number) => apiClient.delete<{ deleted: boolean }>(`/groups/tasks/${taskId}`),
  comments: (taskId: number) => apiClient.get<TaskCommentRow[]>(`/groups/tasks/${taskId}/comments`),
  addComment: (taskId: number, body: string) => apiClient.post<TaskCommentRow>(`/groups/tasks/${taskId}/comments`, { body }),
  standups: (groupId: number, date?: string) =>
    apiClient.get<StandupsDayResponse>(`/groups/${groupId}/standups`, { query: date ? { date } : undefined }),
  myStandups: (from: string, to: string) =>
    apiClient.get<MyStandupHistoryRow[]>('/groups/standups/me', { query: { from, to } }),
  postStandup: (groupId: number, b: { yesterday?: string; today?: string; blockers?: string; standup_date?: string }) =>
    apiClient.post(`/groups/${groupId}/standups`, b),
};

export const essMeetingsApi = {
  colleagues: () => apiClient.get<MeetingColleague[]>('/meetings/colleagues'),
  mine: () => apiClient.get<MeetingRow[]>('/meetings/mine'),
  detail: (id: number) => apiClient.get<MeetingDetailResponse>(`/meetings/${id}`),
  create: (b: {
    title: string;
    description?: string;
    meeting_type: 'ONE_ON_ONE' | 'GROUP';
    start_at: string;
    end_at: string;
    provider: 'MEET' | 'ZOOM' | 'TEAMS' | 'OTHER';
    meeting_link?: string;
    participant_user_ids: number[];
    group_id?: number;
    reminder_minutes_before: number;
    allow_conflicts: boolean;
  }) => apiClient.post<MeetingRow>('/meetings', b),
  update: (id: number, b: { title?: string; description?: string; start_at?: string; end_at?: string; meeting_link?: string; allow_conflicts?: boolean }) =>
    apiClient.patch<MeetingRow>(`/meetings/${id}`, b),
  cancel: (id: number) => apiClient.post<{ status: string }>(`/meetings/${id}/cancel`),
  rsvp: (id: number, rsvp: 'ACCEPTED' | 'DECLINED' | 'TENTATIVE') =>
    apiClient.post<{ rsvp: string }>(`/meetings/${id}/rsvp`, { rsvp }),
};

export const hrPartnersApi = {
  list: (query?: { page?: number; limit?: number; partner_type?: 'HIRING' | 'COMPLIANCE_CA'; status?: string }) =>
    apiClient.getPaged<PartnerRow>('/partners', { query }),
  get: (id: number) =>
    apiClient.get<{
      partner: PartnerRow;
      assignments: Array<{ job_id: number; job_code: string; title: string; status: string; commission_type: string; commission_value: number; revoked_at: string | null }>;
    }>(`/partners/${id}`),
  create: (b: Record<string, unknown>) => apiClient.post<PartnerRow>('/partners', b),
  update: (id: number, b: Record<string, unknown>) => apiClient.patch<PartnerRow>(`/partners/${id}`, b),
  resendInvite: (id: number) => apiClient.post<{ sent: boolean }>(`/partners/${id}/resend-invite`),
  setStatus: (id: number, status: 'ACTIVE' | 'SUSPENDED' | 'TERMINATED') =>
    apiClient.post(`/partners/${id}/status`, { status }),
  invoices: (query?: { page?: number; limit?: number; status?: string }) =>
    apiClient.getPaged<HrPartnerInvoiceRow>('/partners/invoices', { query }),
  downloadInvoice: (id: number) => apiClient.download(`/partners/invoices/${id}/download`),
  reviewInvoice: (id: number, b: { status: 'APPROVED' | 'REJECTED' | 'PAID'; remarks?: string; paid_on?: string; payment_reference?: string }) =>
    apiClient.post(`/partners/invoices/${id}/review`, b),
  complianceSummaries: () => apiClient.get<StatutorySummaryRow[]>('/partners/compliance/summaries'),
  complianceReceipts: () => apiClient.get<ComplianceReceiptRow[]>('/partners/compliance/receipts'),
  generateComplianceSummary: (b: { summary_type: 'PF' | 'ESI' | 'TDS'; year: number; month: number }) =>
    apiClient.post<StatutorySummaryRow>('/partners/compliance/summaries/generate', b),
  downloadComplianceReceipt: (receiptId: number) =>
    apiClient.download(`/partners/compliance/receipts/${receiptId}/download`),
};

export const partnerPortalApi = {
  me: () => apiClient.get<{ id: number; partner_type: 'HIRING' | 'COMPLIANCE_CA'; status: string; company_name: string }>('/portal/me'),
  jobs: () => apiClient.get('/portal/jobs'),
  submitCandidate: (jobId: number, fd: FormData) => apiClient.upload(`/portal/jobs/${jobId}/candidates`, fd),
  candidates: () => apiClient.get('/portal/candidates'),
  candidateDetail: (id: number) => apiClient.get<PortalCandidateDetail>(`/portal/candidates/${id}`),
  invoices: () => apiClient.get<PortalInvoiceRow[]>('/portal/invoices'),
  submitInvoice: (fd: FormData) => apiClient.upload<PortalInvoiceRow>('/portal/invoices', fd),
  complianceSummaries: () => apiClient.get<StatutorySummaryRow[]>('/portal/compliance/summaries'),
  downloadComplianceCsv: (id: number) => apiClient.download(`/portal/compliance/summaries/${id}/download`),
  uploadComplianceReceipt: (id: number, fd: FormData) =>
    apiClient.upload<{ id: number; summary_id: number }>(`/portal/compliance/summaries/${id}/receipt`, fd),
};
