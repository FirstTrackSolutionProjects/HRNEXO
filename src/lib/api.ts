import type {
  ApiErrorDetail,
  ApiErrorPayload,
  ApiSuccess,
  ApprovalRequestRow,
  AttendanceRecord,
  AuditLogRow,
  AuthMeResponse,
  CandidateRow,
  CompanyDashboardData,
  CompanySettingsData,
  EmailHealthData,
  EmailLogRow,
  FeatureRow,
  HiringTatData,
  HrActivityData,
  HrInvitationRow,
  HrUserRow,
  LeaveBalanceRow,
  LoginResponse,
  MeetingRow,
  PaginationMeta,
  PartnerCandidateRow,
  PartnerJobRow,
  PlanCode,
  PlanRow,
  PublicApplyPortalResponse,
  PublicCareersJob,
  PublicCareersResponse,
  RegisterTenantInput,
  RevenueSummary,
  SubscriptionInvoiceRow,
  SuperadminAuditRow,
  SuperadminDashboardData,
  SuperadminTenantDetail,
  SuperadminTenantRow,
  TaskRow,
  TeamMember,
  TenantSubscriptionDetail,
  WorkGroupRow,
} from '@/types';
import { tokenStorage } from '@/utils/storage';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorDetail[] | unknown;
  readonly requestId?: string;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[] | unknown;
    requestId?: string;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.requestId = params.requestId;
  }
}

export interface PaymentGateEvent {
  status: 402;
  code: string;
  message: string;
  path: string;
}

type AuthExpiredListener = () => void;
type PaymentRequiredListener = (event: PaymentGateEvent) => void;

const authExpiredListeners = new Set<AuthExpiredListener>();
const paymentListeners = new Set<PaymentRequiredListener>();

export function onAuthExpired(listener: AuthExpiredListener): () => void {
  authExpiredListeners.add(listener);
  return () => authExpiredListeners.delete(listener);
}

export function onPaymentRequired(listener: PaymentRequiredListener): () => void {
  paymentListeners.add(listener);
  return () => paymentListeners.delete(listener);
}

function notifyAuthExpired() {
  tokenStorage.clear();
  authExpiredListeners.forEach((cb) => cb());
}

function notifyPaymentRequired(event: PaymentGateEvent) {
  paymentListeners.forEach((cb) => cb(event));
}

const PUBLIC_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/register-tenant',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/accept-invite',
]);

let refreshInFlight: Promise<string | null> | null = null;

async function rotateRefreshToken(): Promise<string | null> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return null;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) {
          notifyAuthExpired();
          return null;
        }
        const json = (await res.json()) as ApiSuccess<{
          access_token: string;
          refresh_token: string;
          token_type: 'Bearer';
        }>;
        tokenStorage.setTokens(json.data.access_token, json.data.refresh_token);
        return json.data.access_token;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }

  return refreshInFlight;
}

function buildUrl(path: string, query?: Record<string, string | number | boolean | undefined | null>): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalized}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

async function parseError(res: Response, path: string): Promise<ApiError> {
  let payload: Partial<ApiErrorPayload> | null = null;
  try {
    payload = (await res.json()) as Partial<ApiErrorPayload>;
  } catch {
    payload = null;
  }

  const code = payload?.error?.code || (res.status === 402 ? 'FEATURE_NOT_IN_PLAN' : `HTTP_${res.status}`);
  const message =
    payload?.error?.message ||
    (res.status === 401
      ? 'Your session has expired. Please sign in again.'
      : res.status === 402
        ? 'This feature is not available on your current plan.'
        : res.status >= 500
          ? 'Server error occurred. Please try again.'
          : 'Request failed.');

  const apiErr = new ApiError({
    status: res.status,
    code,
    message,
    details: payload?.error?.details,
    requestId: payload?.error?.request_id,
  });

  if (res.status === 402) {
    notifyPaymentRequired({ status: 402, code, message, path });
  }

  return apiErr;
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  skipAuth?: boolean;
}

async function rawRequest(
  method: string,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
  hasRetried = false,
): Promise<Response> {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = { ...(options.headers ?? {}) };

  if (!isFormData && body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (!options.skipAuth) {
    const token = tokenStorage.getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach HRNEXO API. Make sure the backend server is running.',
    });
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (res.status === 401 && !hasRetried && !options.skipAuth && !PUBLIC_AUTH_PATHS.has(normalizedPath)) {
    const newAccessToken = await rotateRefreshToken();
    if (newAccessToken) {
      return rawRequest(method, path, body, options, true);
    }
    notifyAuthExpired();
  }

  if (!res.ok) {
    throw await parseError(res, normalizedPath);
  }

  return res;
}

async function request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<ApiSuccess<T>> {
  const res = await rawRequest(method, path, body, options);
  return (await res.json()) as ApiSuccess<T>;
}

export const apiClient = {
  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    const res = await request<T>('GET', path, undefined, options);
    return res.data;
  },
  async getPaged<T>(path: string, options?: RequestOptions): Promise<{ data: T[]; meta: PaginationMeta }> {
    const res = await request<T[]>('GET', path, undefined, options);
    return {
      data: res.data,
      meta: res.meta ?? { page: 1, limit: res.data.length || 20, total: res.data.length },
    };
  },
  async post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const res = await request<T>('POST', path, body, options);
    return res.data;
  },
  async put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const res = await request<T>('PUT', path, body, options);
    return res.data;
  },
  async patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const res = await request<T>('PATCH', path, body, options);
    return res.data;
  },
  async delete<T>(path: string, options?: RequestOptions): Promise<T> {
    const res = await request<T>('DELETE', path, undefined, options);
    return res.data;
  },
  async upload<T>(path: string, formData: FormData, options?: RequestOptions): Promise<T> {
    const res = await request<T>('POST', path, formData, options);
    return res.data;
  },
  async download(path: string, options?: RequestOptions): Promise<Blob> {
    const res = await rawRequest('GET', path, undefined, options);
    return res.blob();
  },
};

export const authApi = {
  login(email: string, password: string) {
    return apiClient.post<LoginResponse>('/auth/login', { email, password }, { skipAuth: true });
  },
  registerTenant(input: RegisterTenantInput) {
    return apiClient.post<LoginResponse>('/auth/register-tenant', input, { skipAuth: true });
  },
  acceptInvite(token: string, password: string) {
    return apiClient.post<LoginResponse>('/auth/accept-invite', { token, password }, { skipAuth: true });
  },
  forgotPassword(email: string) {
    return apiClient.post<{ message: string }>('/auth/forgot-password', { email }, { skipAuth: true });
  },
  resetPassword(token: string, new_password: string) {
    return apiClient.post<{ message: string }>('/auth/reset-password', { token, new_password }, { skipAuth: true });
  },
  logout(refresh_token: string) {
    return apiClient.post<{ logged_out: boolean }>('/auth/logout', { refresh_token }, { skipAuth: true });
  },
  me() {
    return apiClient.get<AuthMeResponse>('/auth/me');
  },
  changePassword(current_password: string, new_password: string) {
    return apiClient.post<{ message: string }>('/auth/change-password', { current_password, new_password });
  },
};

export const superadminApi = {
  dashboard() {
    return apiClient.get<SuperadminDashboardData>('/superadmin/dashboard');
  },
  tenants(query?: { page?: number; limit?: number; q?: string; status?: string }) {
    return apiClient.getPaged<SuperadminTenantRow>('/superadmin/tenants', { query });
  },
  tenantDetail(id: number) {
    return apiClient.get<SuperadminTenantDetail>(`/superadmin/tenants/${id}`);
  },
  suspendTenant(id: number, reason: string) {
    return apiClient.post<{ id: number; status: string }>(`/superadmin/tenants/${id}/suspend`, { reason });
  },
  activateTenant(id: number) {
    return apiClient.post<{ id: number; status: string }>(`/superadmin/tenants/${id}/activate`);
  },
  changeTenantPlan(id: number, plan_code: PlanCode, billing_cycle: 'MONTHLY' | 'YEARLY' = 'MONTHLY') {
    return apiClient.patch<{ tenant_id: number; plan: PlanCode }>(`/superadmin/tenants/${id}/plan`, {
      plan_code,
      billing_cycle,
    });
  },
  setTenantFeatureOverride(
    tenantId: number,
    code: string,
    body: { is_enabled: boolean; limit_value?: number | null; reason?: string },
  ) {
    return apiClient.put<{ tenant_id: number; code: string; is_enabled: boolean }>(
      `/superadmin/tenants/${tenantId}/features/${code}`,
      body,
    );
  },
  deleteTenantFeatureOverride(tenantId: number, code: string) {
    return apiClient.delete<{ removed: boolean }>(`/superadmin/tenants/${tenantId}/features/${code}`);
  },
  plans() {
    return apiClient.get<PlanRow[]>('/superadmin/plans');
  },
  features() {
    return apiClient.get<FeatureRow[]>('/superadmin/features');
  },
  updatePlan(
    id: number,
    body: Partial<{
      name: string;
      description: string | null;
      price_monthly: number;
      price_yearly: number;
      max_employees: number | null;
      max_hr_users: number | null;
      is_active: boolean;
    }>,
  ) {
    return apiClient.patch<PlanRow>(`/superadmin/plans/${id}`, body);
  },
  replacePlanFeatures(id: number, features: Array<{ code: string; limit_value?: number | null }>) {
    return apiClient.put<{ plan_id: number; features: string[] }>(`/superadmin/plans/${id}/features`, { features });
  },
  revenue() {
    return apiClient.get<RevenueSummary>('/superadmin/revenue');
  },
  invoices(query?: { page?: number; limit?: number; status?: string; tenant_id?: number }) {
    return apiClient.getPaged<SubscriptionInvoiceRow>('/superadmin/invoices', { query });
  },
  createInvoice(
    tenantId: number,
    body: { amount: number; tax_amount?: number; period_start: string; period_end: string; due_date?: string },
  ) {
    return apiClient.post<SubscriptionInvoiceRow>(`/superadmin/tenants/${tenantId}/invoices`, body);
  },
  payInvoice(invoiceId: number, body: { payment_method: string; payment_reference?: string }) {
    return apiClient.patch<SubscriptionInvoiceRow>(`/superadmin/invoices/${invoiceId}/pay`, body);
  },
  auditLogs(query?: { page?: number; limit?: number; tenant_id?: number; action?: string }) {
    return apiClient.getPaged<SuperadminAuditRow>('/superadmin/logs/audit', { query });
  },
  emailLogs(query?: { page?: number; limit?: number; status?: string; tenant_id?: number }) {
    return apiClient.getPaged<EmailLogRow>('/superadmin/logs/emails', { query });
  },
  emailHealth() {
    return apiClient.get<EmailHealthData>('/superadmin/logs/email-health');
  },
  testEmail(to: string) {
    return apiClient.post<{ email_id: number; queue_result: { sent: number; failed: number; retried: number }; record: EmailLogRow }>('/superadmin/logs/email-test', { to });
  },
  retryEmail(id: number) {
    return apiClient.post<{ queued: boolean }>(`/superadmin/logs/emails/${id}/retry`);
  },
};

export const companyApi = {
  dashboard() {
    return apiClient.get<CompanyDashboardData>('/company/dashboard');
  },
  settings() {
    return apiClient.get<{
      tenant: { id: number; name: string; subdomain: string; status: string };
      settings: CompanySettingsData;
    }>('/company/settings');
  },
  updateSettings(body: Partial<CompanySettingsData>) {
    return apiClient.put<CompanySettingsData>('/company/settings', body);
  },
  subscription() {
    return apiClient.get<TenantSubscriptionDetail>('/company/subscription');
  },
  hrUsers() {
    return apiClient.get<HrUserRow[]>('/company/hr-users');
  },
  hrInvitations() {
    return apiClient.get<HrInvitationRow[]>('/company/hr-invitations');
  },
  resendHrInvitation(id: number, delivery_email?: string) {
    return apiClient.post<{ id: number; email_id: number; delivery_email: string }>(`/company/hr-invitations/${id}/resend`, delivery_email ? { delivery_email } : {});
  },
  inviteHrUser(body: { email: string; personal_email?: string; full_name: string; password?: string; must_change_password?: boolean }) {
    return apiClient.post<{
      mode?: 'DIRECT' | 'INVITE';
      id?: number;
      invitation_id?: number;
      email: string;
      delivery_email?: string;
      email_status?: string;
      full_name?: string;
    }>('/company/hr-users', body);
  },
  emailHealth() {
    return apiClient.get<EmailHealthData>('/company/email-health');
  },
  emailLogs(query?: { page?: number; limit?: number; status?: string }) {
    return apiClient.getPaged<EmailLogRow>('/company/email-logs', { query });
  },
  retryEmail(id: number) {
    return apiClient.post<{ queued: boolean }>(`/company/email-logs/${id}/retry`);
  },
  testEmail(to: string) {
    return apiClient.post<{ email_id: number; queue_result: { sent: number; failed: number; retried: number }; record: EmailLogRow }>('/company/email-test', { to });
  },
  resetHrPassword(id: number, body: { password: string; must_change_password?: boolean }) {
    return apiClient.post<{ id: number; updated: boolean }>(`/company/hr-users/${id}/reset-password`, body);
  },
  setHrUserActive(id: number, is_active: boolean) {
    return apiClient.patch<{ id: number; is_active: boolean }>(`/company/hr-users/${id}/active`, { is_active });
  },
  audit(query?: { page?: number; limit?: number; actor_user_id?: number; entity?: string; action?: string; from?: string; to?: string }) {
    return apiClient.getPaged<AuditLogRow>('/company/audit', { query });
  },
  hrActivity(days = 30) {
    return apiClient.get<HrActivityData>('/company/hr-activity', { query: { days } });
  },
  hiringTat() {
    return apiClient.get<HiringTatData>('/company/hiring-tat');
  },
  approvals(query?: { page?: number; limit?: number; status?: string; request_type?: string }) {
    return apiClient.getPaged<ApprovalRequestRow>('/company/approvals', { query });
  },
  decideApproval(id: number, decision: 'APPROVED' | 'REJECTED', remarks?: string) {
    return apiClient.post<ApprovalRequestRow>(`/company/approvals/${id}/decide`, { decision, remarks });
  },
};

export const employeesApi = {
  me() {
    return apiClient.get<Record<string, unknown>>('/employees/me');
  },
  team() {
    return apiClient.get<TeamMember[]>('/employees/team');
  },
};

export const recruitmentApi = {
  candidates(query?: { page?: number; limit?: number; stage?: string; q?: string }) {
    return apiClient.getPaged<CandidateRow>('/recruitment/candidates', { query });
  },
  jobs(query?: { page?: number; limit?: number; status?: string }) {
    return apiClient.getPaged<Record<string, unknown>>('/recruitment/jobs', { query });
  },
};

export const attendanceApi = {
  today() {
    return apiClient.get<AttendanceRecord | null>('/attendance/today');
  },
  checkIn(coords?: { lat?: number; lng?: number }) {
    return apiClient.post<AttendanceRecord>('/attendance/check-in', coords ?? {});
  },
  checkOut(coords?: { lat?: number; lng?: number }) {
    return apiClient.post<AttendanceRecord>('/attendance/check-out', coords ?? {});
  },
};

export const publicCareersApi = {
  company(companySlug: string) {
    return apiClient.get<PublicCareersResponse>(`/public/careers/${companySlug}`, { skipAuth: true });
  },
  job(companySlug: string, jobId: number) {
    return apiClient.get<{ company: PublicCareersResponse['company']; job: PublicCareersJob }>(
      `/public/careers/${companySlug}/jobs/${jobId}`,
      { skipAuth: true },
    );
  },
  apply(companySlug: string, jobId: number, formData: FormData) {
    return apiClient.upload<{ application_id: number; application_ref?: string; job_code: string; job_title: string; stage: string }>(
      `/public/careers/${companySlug}/jobs/${jobId}/apply`,
      formData,
      { skipAuth: true },
    );
  },
};

export const publicApplyApi = {
  getJob(token: string) {
    return apiClient.get<PublicApplyPortalResponse>(`/public/apply/${token}`, { skipAuth: true });
  },
  sendOtp(token: string, email: string) {
    return apiClient.post<{ sent: boolean; email: string; expires_in_seconds: number; delivery_mode: string; dev_otp?: string }>(
      `/public/apply/${token}/send-otp`,
      { email },
      { skipAuth: true },
    );
  },
  verifyOtp(token: string, email: string, otp: string) {
    return apiClient.post<{ verified: boolean; email: string; verification_token: string }>(
      `/public/apply/${token}/verify-otp`,
      { email, otp },
      { skipAuth: true },
    );
  },
  submit(token: string, formData: FormData) {
    return apiClient.upload<{ application_id: number; application_ref: string; job_code: string; job_title: string; stage: string; submitted_at: string }>(
      `/public/apply/${token}/submit`,
      formData,
      { skipAuth: true },
    );
  },
};

export const leavesApi = {
  myBalances() {
    return apiClient.get<LeaveBalanceRow[]>('/leaves/balances/me');
  },
};

export type TaskBoardStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED' | 'BLOCKED';

export const groupsApi = {
  list() {
    return apiClient.get<WorkGroupRow[]>('/groups');
  },
  myTasks() {
    return apiClient.get<TaskRow[]>('/groups/tasks/me');
  },
  board(groupId: number) {
    return apiClient.get<Record<TaskBoardStatus, TaskRow[]>>(`/groups/${groupId}/board`);
  },
  moveTask(taskId: number, status: TaskBoardStatus, progress_percent?: number) {
    return apiClient.post<TaskRow>(`/groups/tasks/${taskId}/move`, { status, ...(progress_percent !== undefined ? { progress_percent } : {}) });
  },
};

export const publicOfferApi = {
  get(token: string) {
    return apiClient.get<import('@/types').PublicOfferPortalResponse>(`/public/offer/${token}`, { skipAuth: true });
  },
  respond(token: string, body: { accepted: boolean; decline_reason?: string }) {
    return apiClient.post<{ status: 'ACCEPTED' | 'DECLINED'; responded_at: string }>(
      `/public/offer/${token}/respond`,
      body,
      { skipAuth: true },
    );
  },
};

export const meetingsApi = {
  mine() {
    return apiClient.get<MeetingRow[]>('/meetings/mine');
  },
};

export const portalApi = {
  jobs() {
    return apiClient.get<PartnerJobRow[]>('/portal/jobs');
  },
  candidates() {
    return apiClient.get<PartnerCandidateRow[]>('/portal/candidates');
  },
  submitCandidate(jobId: number, formData: FormData) {
    return apiClient.upload<{ id: number; job_id: number; stage: string }>(`/portal/jobs/${jobId}/candidates`, formData);
  },
};
