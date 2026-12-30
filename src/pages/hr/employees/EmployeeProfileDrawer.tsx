import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  DollarSign,
  Download,
  Edit2,
  FileCheck,
  FileText,
  GraduationCap,
  Laptop,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  User,
  X,
} from 'lucide-react';
import { Button, FormInput, FormSelect, Skeleton, SlideOverDrawer, StatusBadge } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrAssetsApi, hrAttendanceApi, hrDocumentsApi, hrEmployeesApi, hrLeavesApi } from '@/lib/hrApi';
import type { AttendanceRecord, LeaveBalanceRow } from '@/types';
import type {
  AssetAllocationHistoryRow,
  CareerEventRow,
  CompensationRow,
  EmployeeDocumentRow,
  EmployeeEducationRow,
  EmployeePrevEmploymentRow,
  EmployeeRow,
  GeneratedDocumentRow,
  OnboardingProgressSummary,
  OnboardingTaskRow,
} from '@/types/hr';
import { formatDate, formatINR } from '@/utils/format';
import type { LifecycleModalKind } from './LifecycleModals';

interface EmployeeProfileDrawerProps {
  employeeId: number | null;
  canWrite: boolean;
  onClose: () => void;
  onOpenAction: (kind: LifecycleModalKind, employee: EmployeeRow) => void;
  onEdit?: (employee: EmployeeRow) => void;
  onFileResignation?: (employee: EmployeeRow) => void;
  onUpdated: () => void;
}

type DrawerTab =
  | 'personal'
  | 'identity_bank'
  | 'education_exp'
  | 'statutory'
  | 'documents'
  | 'employment_comp'
  | 'onboarding'
  | 'career'
  | 'attendance'
  | 'leaves'
  | 'assets';

const DOC_TYPES = [
  { value: 'PHOTO', label: 'Passport Photo' },
  { value: 'PAN_CARD', label: 'PAN Card' },
  { value: 'AADHAAR_CARD', label: 'Aadhaar Card' },
  { value: 'ALT_ID', label: 'Alternative Identity Document' },
  { value: 'CANCELLED_CHEQUE', label: 'Cancelled Cheque / Passbook' },
  { value: 'EDUCATION_CERTIFICATE', label: 'Education Certificate / Marksheet' },
  { value: 'EXPERIENCE_LETTER', label: 'Experience / Relieving Letter' },
  { value: 'SALARY_SLIPS', label: 'Salary Slips (Last 3 Months)' },
  { value: 'FORM_16', label: 'Form 16 / Tax Document' },
  { value: 'PF_FORM_11', label: 'EPF Form 11' },
  { value: 'ESIC_FORM_1', label: 'ESIC Form 1' },
  { value: 'GRATUITY_FORM_F', label: 'Gratuity Nomination (Form F)' },
  { value: 'SIGNED_OFFER_LETTER', label: 'Signed Offer / Appointment Letter' },
  { value: 'NDA', label: 'NDA Document' },
  { value: 'CODE_OF_CONDUCT', label: 'Code of Conduct' },
  { value: 'POSH', label: 'POSH Acknowledgement' },
  { value: 'RESUME', label: 'Resume / CV' },
  { value: 'OTHER', label: 'Other Document' },
];

function docTone(status: string): 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  if (status === 'VERIFIED') return 'success';
  if (status === 'SUBMITTED') return 'info';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED') return 'error';
  return 'neutral';
}

function BoolPill({ label, value }: { label: string; value?: unknown }) {
  const ok = Boolean(value);
  return (
    <div className="flex items-center justify-between rounded-lg border border-border dark:border-gray-800 px-3 py-2 text-xs">
      <span className="text-muted">{label}</span>
      <StatusBadge tone={ok ? 'success' : 'neutral'}>{ok ? 'Yes' : 'No'}</StatusBadge>
    </div>
  );
}

export function EmployeeProfileDrawer({
  employeeId,
  canWrite,
  onClose,
  onOpenAction,
  onEdit,
  onFileResignation,
  onUpdated,
}: EmployeeProfileDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('personal');
  const [emp, setEmp] = useState<EmployeeRow | null>(null);
  const [comp, setComp] = useState<CompensationRow[]>([]);
  const [tasks, setTasks] = useState<OnboardingTaskRow[]>([]);
  const [educations, setEducations] = useState<EmployeeEducationRow[]>([]);
  const [prevEmployments, setPrevEmployments] = useState<EmployeePrevEmploymentRow[]>([]);
  const [empDocs, setEmpDocs] = useState<EmployeeDocumentRow[]>([]);
  const [progress, setProgress] = useState<OnboardingProgressSummary | null>(null);
  const [timeline, setTimeline] = useState<CareerEventRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceRow[]>([]);
  const [allocations, setAllocations] = useState<AssetAllocationHistoryRow[]>([]);
  const [genDocs, setGenDocs] = useState<GeneratedDocumentRow[]>([]);
  const [inviteInfo, setInviteInfo] = useState<Awaited<ReturnType<typeof hrEmployeesApi.invitationStatus>> | null>(null);
  const [devActivationUrl, setDevActivationUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Add onboarding task form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCat, setNewTaskCat] = useState('OTHER');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [taskBusy, setTaskBusy] = useState(false);

  // Education quick add
  const [eduQual, setEduQual] = useState('');
  const [eduInst, setEduInst] = useState('');
  const [eduYear, setEduYear] = useState('');
  const [eduPct, setEduPct] = useState('');
  const [eduBusy, setEduBusy] = useState(false);

  // Previous employment quick add
  const [prevComp, setPrevComp] = useState('');
  const [prevDesg, setPrevDesg] = useState('');
  const [prevStart, setPrevStart] = useState('');
  const [prevEnd, setPrevEnd] = useState('');
  const [prevCtc, setPrevCtc] = useState('');
  const [prevBusy, setPrevBusy] = useState(false);

  // Document upload / replace / reject
  const [uploadDocType, setUploadDocType] = useState('PAN_CARD');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadReplaceId, setUploadReplaceId] = useState<number | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [rejectDocId, setRejectDocId] = useState<number | null>(null);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [verifyBusyId, setVerifyBusyId] = useState<number | null>(null);
  const [activateBusy, setActivateBusy] = useState(false);

  // Leave balance quick adjust
  const [adjTypeId, setAdjTypeId] = useState('');
  const [adjDays, setAdjDays] = useState('1');
  const [adjReason, setAdjReason] = useState('');
  const [adjBusy, setAdjBusy] = useState(false);

  const load = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true);
    setErr(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const from = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const year = new Date().getFullYear();
      const [fullProfile, tl, att, bal, asg, docList, invStat] = await Promise.all([
        hrEmployeesApi.fullProfile(employeeId),
        hrEmployeesApi.careerTimeline(employeeId),
        hrAttendanceApi.records({ employee_id: employeeId, from, to: today, limit: 30 }).catch(() => ({
          data: [],
          meta: { page: 1, limit: 30, total: 0, totalPages: 1 },
        })),
        hrLeavesApi.employeeBalances(employeeId, year).catch(() => [] as LeaveBalanceRow[]),
        hrAssetsApi.employeeAllocations(employeeId).catch(() => [] as AssetAllocationHistoryRow[]),
        hrDocumentsApi.list({ employee_id: employeeId }).catch(() => [] as GeneratedDocumentRow[]),
        hrEmployeesApi.invitationStatus(employeeId).catch(() => null),
      ]);
      setEmp(fullProfile.employee);
      setEducations(fullProfile.educations);
      setPrevEmployments(fullProfile.previous_employments);
      setEmpDocs(fullProfile.documents);
      setTasks(fullProfile.onboarding_tasks);
      setComp(fullProfile.compensation);
      setProgress(fullProfile.progress);
      setTimeline(tl);
      setAttendance(att.data);
      setBalances(bal);
      if (bal.length > 0 && !adjTypeId) setAdjTypeId(String(bal[0].leave_type_id));
      setAllocations(asg);
      setGenDocs(docList);
      setInviteInfo(invStat);
      setDevActivationUrl(null);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Unable to load full employee profile.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, adjTypeId]);

  useEffect(() => {
    if (employeeId) {
      setTab('personal');
      setMsg(null);
      setErr(null);
      load();
    } else {
      setEmp(null);
    }
  }, [employeeId, load]);

  const toggleTask = async (task: OnboardingTaskRow) => {
    if (!emp || !canWrite) return;
    const next = task.status === 'DONE' ? 'PENDING' : 'DONE';
    await hrEmployeesApi.updateOnboardingTask(emp.id, task.id, next);
    await load();
    onUpdated();
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!emp || !newTaskTitle.trim()) return;
    setTaskBusy(true);
    try {
      await hrEmployeesApi.addOnboardingTask(emp.id, {
        title: newTaskTitle.trim(),
        category: newTaskCat,
        due_date: newTaskDue || undefined,
      });
      setNewTaskTitle('');
      setNewTaskDue('');
      await load();
      onUpdated();
    } finally {
      setTaskBusy(false);
    }
  };

  const handleAddEducation = async (e: FormEvent) => {
    e.preventDefault();
    if (!emp || !eduQual.trim() || !eduInst.trim()) return;
    setEduBusy(true);
    setErr(null);
    try {
      await hrEmployeesApi.addEducation(emp.id, {
        qualification: eduQual.trim(),
        institution: eduInst.trim(),
        passing_year: eduYear ? Number(eduYear) : null,
        grade_or_percentage: eduPct.trim() || null,
      });
      setEduQual('');
      setEduInst('');
      setEduYear('');
      setEduPct('');
      setMsg('Education record added.');
      await load();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Unable to add education record.');
    } finally {
      setEduBusy(false);
    }
  };

  const handleDeleteEducation = async (eduId: number) => {
    if (!emp) return;
    await hrEmployeesApi.deleteEducation(emp.id, eduId);
    await load();
  };

  const handleAddPrevEmp = async (e: FormEvent) => {
    e.preventDefault();
    if (!emp || !prevComp.trim() || !prevDesg.trim()) return;
    setPrevBusy(true);
    setErr(null);
    try {
      await hrEmployeesApi.addPreviousEmployment(emp.id, {
        company_name: prevComp.trim(),
        designation: prevDesg.trim(),
        start_date: prevStart || null,
        end_date: prevEnd || null,
        last_ctc: prevCtc ? Number(prevCtc) : null,
      });
      setPrevComp('');
      setPrevDesg('');
      setPrevStart('');
      setPrevEnd('');
      setPrevCtc('');
      setMsg('Previous employment record added.');
      await load();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Unable to add previous employment.');
    } finally {
      setPrevBusy(false);
    }
  };

  const handleDeletePrevEmp = async (prevId: number) => {
    if (!emp) return;
    await hrEmployeesApi.deletePreviousEmployment(emp.id, prevId);
    await load();
  };

  const handleUploadDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!emp || !uploadFile) return;
    setUploadBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('doc_type', uploadDocType);
      if (uploadTitle.trim()) fd.append('title', uploadTitle.trim());
      if (uploadReplaceId) fd.append('replace_doc_id', String(uploadReplaceId));
      await hrEmployeesApi.uploadDocument(emp.id, fd);
      setUploadFile(null);
      setUploadTitle('');
      setUploadReplaceId(null);
      setMsg('Document uploaded cleanly.');
      await load();
      onUpdated();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Document upload failed.');
    } finally {
      setUploadBusy(false);
    }
  };

  const downloadEmployeeDoc = async (doc: EmployeeDocumentRow) => {
    if (!emp) return;
    try {
      const blob = await hrEmployeesApi.downloadDocument(emp.id, doc.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.file_original_name || `${doc.doc_type}-${doc.id}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Download failed.');
    }
  };

  const handleVerifyDoc = async (docId: number, decision: 'VERIFIED' | 'REJECTED', remarks?: string) => {
    if (!emp) return;
    setVerifyBusyId(docId);
    setErr(null);
    try {
      await hrEmployeesApi.verifyDocument(emp.id, docId, { decision, remarks });
      setRejectDocId(null);
      setRejectRemarks('');
      setMsg(`Document marked ${decision}.`);
      await load();
      onUpdated();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Verification failed.');
    } finally {
      setVerifyBusyId(null);
    }
  };

  const handleVerifyOnboarding = async () => {
    if (!emp) return;
    setActivateBusy(true);
    setErr(null);
    try {
      await hrEmployeesApi.verifyOnboarding(emp.id);
      setMsg('Employee onboarding verified and status activated to ACTIVE.');
      await load();
      onUpdated();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Unable to complete onboarding verification.');
    } finally {
      setActivateBusy(false);
    }
  };

  const handleAdjustLeave = async (e: FormEvent) => {
    e.preventDefault();
    if (!emp || !adjTypeId || !adjReason.trim()) return;
    setAdjBusy(true);
    setMsg(null);
    try {
      await hrLeavesApi.adjustBalance({
        employee_id: emp.id,
        leave_type_id: Number(adjTypeId),
        year: new Date().getFullYear(),
        days: Number(adjDays),
        reason: adjReason.trim(),
      });
      setAdjReason('');
      setMsg('Leave balance adjusted.');
      await load();
    } finally {
      setAdjBusy(false);
    }
  };

  const handleReturnAsset = async (allocationId: number) => {
    setMsg(null);
    await hrAssetsApi.returnAllocation(allocationId, {
      return_condition: 'GOOD',
      recovery_amount: 0,
      remarks: 'Returned via HR employee profile',
    });
    setMsg('Asset marked returned.');
    await load();
  };

  const downloadGenDoc = async (doc: GeneratedDocumentRow) => {
    const blob = await hrDocumentsApi.download(doc.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.doc_type}-${doc.id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentAddrText = emp?.address_line
    ? [emp.address_line, emp.city, emp.state, emp.postal_code, emp.country].filter(Boolean).join(', ')
    : '—';
  const permAddrText = emp?.same_as_current_address
    ? currentAddrText
    : emp?.permanent_address_line
      ? [emp.permanent_address_line, emp.permanent_city, emp.permanent_state, emp.permanent_postal_code, emp.permanent_country]
          .filter(Boolean)
          .join(', ')
      : '—';

  const consents = (emp?.consents_json ?? {}) as Record<string, unknown>;
  const gratNominee = (emp?.gratuity_nominee_json ?? {}) as Record<string, unknown>;
  const investDecl = (emp?.investment_declaration_json ?? {}) as Record<string, unknown>;

  return (
    <SlideOverDrawer
      open={Boolean(employeeId)}
      onClose={onClose}
      width={720}
      title={emp ? `${emp.first_name} ${emp.last_name}` : 'Employee 360° Profile'}
      subtitle={emp ? `${emp.employee_code} · ${emp.designation_title ?? 'Unassigned'} · ${emp.department_name ?? 'No dept'}` : ''}
    >
      {loading && !emp ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : emp ? (
        <div className="space-y-5">
          {/* Header status + actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StatusBadge
                tone={emp.status === 'ACTIVE' ? 'success' : emp.status === 'ON_NOTICE' ? 'warning' : emp.status === 'ONBOARDING' ? 'info' : 'neutral'}
                dot
              >
                {emp.status}
              </StatusBadge>
              {progress && (
                <StatusBadge tone={progress.overall_percent === 100 ? 'success' : 'brand'}>
                  Onboarding {progress.overall_percent}%
                </StatusBadge>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {canWrite && !emp.user_id && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    setErr(null);
                    setMsg(null);
                    try {
                      const out = await hrEmployeesApi.resendInvite(emp.id);
                      setMsg(`Portal activation invite queued to ${out.delivery_email} (${out.delivery_mode}: ${out.email_status}).`);
                      setDevActivationUrl(out.dev_activation_url ?? null);
                      const inv = await hrEmployeesApi.invitationStatus(emp.id).catch(() => null);
                      if (inv) setInviteInfo(inv);
                    } catch (e2) {
                      setErr(e2 instanceof ApiError ? e2.message : 'Unable to send invite.');
                    }
                  }}
                >
                  Resend Invite
                </Button>
              )}
              {canWrite && emp.status === 'ONBOARDING' && (
                <Button size="sm" variant="secondary" isLoading={activateBusy} onClick={handleVerifyOnboarding} leftIcon={<Check size={13} />}>
                  Activate
                </Button>
              )}
              {canWrite && onEdit && (
                <Button size="sm" variant="outline" onClick={() => onEdit(emp)} leftIcon={<Edit2 size={13} />}>Edit</Button>
              )}
              {canWrite && ['ONBOARDING', 'ACTIVE', 'ON_NOTICE'].includes(emp.status) && (
                <>
                  <Button size="sm" variant="outline" onClick={() => onOpenAction('move', emp)}>Move</Button>
                  <Button size="sm" variant="outline" onClick={() => onOpenAction('salary', emp)}>Revise Pay</Button>
                  {onFileResignation && ['ACTIVE', 'ONBOARDING'].includes(emp.status) && (
                    <Button size="sm" variant="outline" onClick={() => onFileResignation(emp)}>Resign</Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => onOpenAction('exit', emp)} leftIcon={<LogOut size={13} className="text-error" />}>Exit</Button>
                </>
              )}
              {!['ACTIVE', 'ONBOARDING'].includes(emp.status) && (
                <Button size="sm" variant="secondary" onClick={() => onOpenAction('fnf', emp)}>FnF Settlement</Button>
              )}
            </div>
          </div>

          {msg && (
            <div className="rounded-lg border border-success-100 bg-success-50 dark:bg-success-700/20 px-3 py-2 text-xs text-success-700 dark:text-success-100 space-y-2">
              <p>{msg}</p>
              {devActivationUrl && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    readOnly
                    value={devActivationUrl}
                    className="flex-1 min-w-[220px] rounded border border-border bg-white dark:bg-gray-900 px-2 py-1 font-mono text-[11px] text-primary dark:text-gray-100"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void navigator.clipboard?.writeText(devActivationUrl)}
                  >
                    Copy Activation Link
                  </Button>
                </div>
              )}
            </div>
          )}
          {inviteInfo && (
            <div className="rounded-lg border border-border dark:border-gray-800 bg-subtle/40 dark:bg-gray-800/40 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="font-semibold text-primary dark:text-gray-100">Portal Access: </span>
                {inviteInfo.has_user_account && inviteInfo.user_account ? (
                  <span className="text-success-700 dark:text-success-200">
                    Active ({inviteInfo.user_account.email} · {inviteInfo.user_account.is_active ? 'Enabled' : 'Disabled'}
                    {inviteInfo.user_account.last_login_at ? ` · Last login ${formatDate(inviteInfo.user_account.last_login_at)}` : ' · Not logged in yet'})
                  </span>
                ) : inviteInfo.invitation ? (
                  <span className="text-muted">
                    Invite #{inviteInfo.invitation.id} ({inviteInfo.invitation.invite_status}) →{' '}
                    <span className="font-mono">{inviteInfo.invitation.delivery_email}</span> ·{' '}
                    Email: <strong>{inviteInfo.invitation.delivery_mode} / {inviteInfo.invitation.email_status ?? 'UNKNOWN'}</strong>
                    {inviteInfo.invitation.last_error ? ` (${inviteInfo.invitation.last_error})` : ''}
                  </span>
                ) : (
                  <span className="text-muted">No portal login or invitation issued yet. Click Resend Invite to create one.</span>
                )}
              </div>
              <StatusBadge tone={inviteInfo.has_user_account ? 'success' : inviteInfo.invitation?.invite_status === 'PENDING' ? 'warning' : 'neutral'}>
                {inviteInfo.has_user_account ? 'ACCOUNT LINKED' : inviteInfo.invitation?.invite_status ?? 'NOT INVITED'}
              </StatusBadge>
            </div>
          )}
          {err && (
            <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-700/20 px-3 py-2 text-xs text-error-700 dark:text-error-100">
              {err}
            </div>
          )}

          {/* 360 Tabs covering all 12 Sections + Ops */}
          <div className="flex items-center gap-1 border-b border-border dark:border-gray-800 overflow-x-auto pb-0.5">
            {([
              ['personal', 'Personal & Contact'],
              ['identity_bank', 'Identity & Bank'],
              ['education_exp', `Edu & Exp (${educations.length + prevEmployments.length})`],
              ['statutory', 'Statutory'],
              ['documents', `Documents (${empDocs.length})`],
              ['employment_comp', 'Employment & Pay'],
              ['onboarding', `Checklist (${tasks.filter((t) => t.status === 'DONE').length}/${tasks.length})`],
              ['career', 'Career'],
              ['attendance', `Attendance (${attendance.length})`],
              ['leaves', `Leaves (${balances.length})`],
              ['assets', `Assets (${allocations.length})`],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-9 px-3 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                  tab === id ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted hover:text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Section 1 & 2: Personal + Contact & Emergency */}
          {tab === 'personal' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-2.5">
                <p className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                  <User size={14} className="text-brand-500" /> Personal Information
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div><p className="text-muted">Full Legal Name</p><p className="mt-0.5 font-medium">{emp.full_legal_name ?? `${emp.first_name} ${emp.last_name}`}</p></div>
                  <div><p className="text-muted">Date of Birth</p><p className="font-mono mt-0.5">{emp.date_of_birth ? formatDate(emp.date_of_birth) : '—'}</p></div>
                  <div><p className="text-muted">Gender</p><p className="mt-0.5">{emp.gender ?? '—'}</p></div>
                  <div><p className="text-muted">Source Candidate ID</p><p className="font-mono mt-0.5">{emp.source_candidate_id ? `#${emp.source_candidate_id}` : '—'}</p></div>
                  <div><p className="text-muted">Portal Submitted</p><p className="mt-0.5">{emp.onboarding_submitted_at ? formatDate(emp.onboarding_submitted_at) : 'Pending'}</p></div>
                  <div><p className="text-muted">Onboarding Verified</p><p className="mt-0.5">{emp.onboarding_verified_at ? formatDate(emp.onboarding_verified_at) : 'Pending'}</p></div>
                </div>
              </div>

              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-3">
                <p className="font-semibold text-primary dark:text-gray-100">Contact & Emergency Details</p>
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-muted">Work Email</p><p className="font-mono mt-0.5">{emp.work_email}</p></div>
                  <div><p className="text-muted">Personal Email</p><p className="font-mono mt-0.5">{emp.personal_email ?? '—'}</p></div>
                  <div><p className="text-muted">Phone</p><p className="font-mono mt-0.5">{emp.phone ?? '—'}</p></div>
                  <div>
                    <p className="text-muted">Emergency Contact</p>
                    <p className="mt-0.5">
                      {emp.emergency_contact_name
                        ? `${emp.emergency_contact_name} (${emp.emergency_contact_relation ?? 'Contact'}) · ${emp.emergency_contact_phone ?? '—'}`
                        : '—'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border dark:border-gray-800">
                  <div><p className="text-muted">Current Address</p><p className="mt-0.5">{currentAddrText}</p></div>
                  <div><p className="text-muted">Permanent Address</p><p className="mt-0.5">{permAddrText}</p></div>
                </div>
              </div>
            </div>
          )}

          {/* Section 3 & 4: Identity/Tax + Banking/Payroll */}
          {tab === 'identity_bank' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-2.5">
                <p className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                  <Lock size={13} className="text-brand-500" /> Identity & Tax Declarations
                </p>
                <div className="grid grid-cols-2 gap-3 font-mono">
                  <div><p className="text-muted font-sans">PAN</p><p>{emp.pan_number ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">Aadhaar</p><p>{emp.aadhaar_number ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">Alt ID Type</p><p className="font-sans">{emp.alt_id_type ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">Alt ID Number</p><p>{emp.alt_id_number ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">Tax Regime</p><p className="font-sans">{emp.tax_regime ?? 'NEW'}</p></div>
                  <div><p className="text-muted font-sans">80C Declared</p><p>{investDecl.section_80c ? formatINR(Number(investDecl.section_80c)) : '—'}</p></div>
                </div>
              </div>

              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-2.5">
                <p className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                  <Building2 size={13} className="text-brand-500" /> Banking & Payroll Accounts
                </p>
                <div className="grid grid-cols-2 gap-3 font-mono">
                  <div><p className="text-muted font-sans">Account Holder</p><p className="font-sans">{emp.bank_account_holder ?? `${emp.first_name} ${emp.last_name}`}</p></div>
                  <div><p className="text-muted font-sans">Bank Name</p><p className="font-sans">{emp.bank_name ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">Account No</p><p>{emp.bank_account_no ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">IFSC Code</p><p>{emp.ifsc_code ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">UAN Number</p><p>{emp.uan_number ?? '—'}</p></div>
                  <div><p className="text-muted font-sans">Previous PF Account</p><p>{emp.previous_pf_number ?? '—'}</p></div>
                </div>
              </div>
            </div>
          )}

          {/* Section 5 & 6: Education & Previous Employment */}
          {tab === 'education_exp' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-3">
                <p className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                  <GraduationCap size={14} className="text-brand-500" /> Education Records
                </p>
                {educations.length === 0 ? (
                  <p className="text-muted">No education records uploaded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {educations.map((ed) => (
                      <div key={ed.id} className="rounded-lg border border-border dark:border-gray-800 p-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold">{ed.qualification}</p>
                          <p className="text-muted">
                            {ed.institution} {ed.passing_year ? `· ${ed.passing_year}` : ''} {ed.grade_or_percentage ? `· ${ed.grade_or_percentage}` : ''}
                          </p>
                        </div>
                        {canWrite && (
                          <button type="button" onClick={() => handleDeleteEducation(ed.id)} className="text-muted hover:text-error" title="Remove">
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {canWrite && (
                  <form onSubmit={handleAddEducation} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-border dark:border-gray-800">
                    <FormInput placeholder="Qualification" required value={eduQual} onChange={(e) => setEduQual(e.target.value)} />
                    <FormInput placeholder="Institution" required value={eduInst} onChange={(e) => setEduInst(e.target.value)} />
                    <FormInput placeholder="Year" type="number" value={eduYear} onChange={(e) => setEduYear(e.target.value)} />
                    <div className="flex gap-1.5">
                      <FormInput placeholder="%/CGPA" value={eduPct} onChange={(e) => setEduPct(e.target.value)} />
                      <Button type="submit" size="sm" isLoading={eduBusy}><Plus size={13} /></Button>
                    </div>
                  </form>
                )}
              </div>

              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-3">
                <p className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                  <Briefcase size={14} className="text-brand-500" /> Previous Employment History
                </p>
                {prevEmployments.length === 0 ? (
                  <p className="text-muted">No previous employment records recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {prevEmployments.map((pe) => (
                      <div key={pe.id} className="rounded-lg border border-border dark:border-gray-800 p-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold">{pe.designation ?? 'Role'} · {pe.company_name}</p>
                          <p className="text-muted font-mono">
                            {pe.start_date ? formatDate(pe.start_date) : '?'} → {pe.end_date ? formatDate(pe.end_date) : '?'}
                            {pe.last_ctc ? ` · CTC ${formatINR(pe.last_ctc)}` : ''}
                          </p>
                        </div>
                        {canWrite && (
                          <button type="button" onClick={() => handleDeletePrevEmp(pe.id)} className="text-muted hover:text-error" title="Remove">
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {canWrite && (
                  <form onSubmit={handleAddPrevEmp} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border dark:border-gray-800">
                    <FormInput placeholder="Previous Company" required value={prevComp} onChange={(e) => setPrevComp(e.target.value)} />
                    <FormInput placeholder="Designation" required value={prevDesg} onChange={(e) => setPrevDesg(e.target.value)} />
                    <FormInput placeholder="Last CTC (INR)" type="number" value={prevCtc} onChange={(e) => setPrevCtc(e.target.value)} />
                    <FormInput label="Start" type="date" value={prevStart} onChange={(e) => setPrevStart(e.target.value)} />
                    <FormInput label="End" type="date" value={prevEnd} onChange={(e) => setPrevEnd(e.target.value)} />
                    <div className="flex items-end">
                      <Button type="submit" size="sm" isLoading={prevBusy} leftIcon={<Plus size={13} />}>Add Employer</Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* Section 7: Statutory Compliance */}
          {tab === 'statutory' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-3">
                <p className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                  <ShieldCheck size={14} className="text-brand-500" /> Indian Statutory Applicability & Nominations
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-muted">EPF / PF Eligible</p><p className="mt-0.5 font-medium">{emp.epf_applicable ? 'Yes' : 'Exempt / Not Applicable'}</p></div>
                  <div><p className="text-muted">Form 11 Submitted</p><p className="mt-0.5">{emp.epf_form11_submitted ? 'Yes' : 'Pending'}</p></div>
                  <div><p className="text-muted">ESIC Eligible / No</p><p className="font-mono mt-0.5">{emp.esic_applicable ? (emp.esic_number || 'Applicable (No. pending)') : 'Not Applicable'}</p></div>
                  <div><p className="text-muted">Professional Tax</p><p className="mt-0.5">{emp.pt_applicable ? (emp.pt_state || 'Applicable') : 'Exempt'}</p></div>
                  <div><p className="text-muted">Gratuity Eligible</p><p className="mt-0.5">{emp.gratuity_applicable ? 'Yes' : 'No'}</p></div>
                  <div>
                    <p className="text-muted">Gratuity Nominee</p>
                    <p className="mt-0.5">
                      {gratNominee.name ? `${String(gratNominee.name)} (${String(gratNominee.relation ?? 'Nominee')})` : '—'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-2">
                <p className="font-semibold text-primary dark:text-gray-100">Policy Acknowledgements & Consents</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <BoolPill label="Background Verification Consent" value={consents.bgv_consent} />
                  <BoolPill label="Data Privacy Consent" value={consents.data_privacy_consent} />
                  <BoolPill label="Signed Offer / Appointment" value={consents.signed_offer_letter} />
                  <BoolPill label="NDA Acknowledged" value={consents.nda_acknowledged} />
                  <BoolPill label="Code of Conduct Acknowledged" value={consents.code_of_conduct_acknowledged} />
                  <BoolPill label="POSH Policy Acknowledged" value={consents.posh_acknowledged} />
                </div>
              </div>
            </div>
          )}

          {/* Section 8: Documents (Upload, Replace, Download, Verify/Reject + Generated Letters) */}
          {tab === 'documents' && (
            <div className="space-y-4 text-xs">
              {canWrite && (
                <form onSubmit={handleUploadDoc} className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Upload size={13} className="text-brand-500" />
                      {uploadReplaceId ? 'Replace Employee Document (New Version)' : 'Upload / Replace Employee Document'}
                    </p>
                    {uploadReplaceId && (
                      <button type="button" onClick={() => setUploadReplaceId(null)} className="text-muted hover:text-primary">Cancel Replace</button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <FormSelect value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)} options={DOC_TYPES} />
                    <FormInput placeholder="Document label (optional)" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} />
                    <input
                      type="file"
                      required
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                      onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                      className="text-xs file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border file:border-border file:text-xs"
                    />
                  </div>
                  <Button type="submit" size="sm" variant="secondary" isLoading={uploadBusy} disabled={!uploadFile} leftIcon={<Upload size={13} />}>
                    Upload Document
                  </Button>
                </form>
              )}

              <div className="space-y-2">
                <p className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                  <FileCheck size={14} className="text-brand-500" /> Uploaded & Required Documents
                </p>
                {empDocs.length === 0 ? (
                  <p className="py-4 text-center text-muted">No employee documents recorded yet.</p>
                ) : (
                  <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
                    {empDocs.map((d) => (
                      <div key={d.id} className="p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-medium flex items-center gap-1.5">
                              <span>{d.title}</span>
                              <span className="font-mono text-[10px] text-muted">v{d.version}</span>
                              <StatusBadge tone={docTone(d.status)}>{d.status}</StatusBadge>
                            </p>
                            <p className="text-[11px] font-mono text-muted">
                              {d.doc_type}{d.file_original_name ? ` · ${d.file_original_name}` : ''}
                              {d.uploaded_at ? ` · ${formatDate(d.uploaded_at)}` : ''}
                            </p>
                            {d.remarks && <p className="text-[11px] text-error mt-0.5">Remark: {d.remarks}</p>}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {d.file_original_name && (
                              <Button size="sm" variant="ghost" onClick={() => downloadEmployeeDoc(d)} leftIcon={<Download size={12} />}>
                                File
                              </Button>
                            )}
                            {canWrite && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setUploadReplaceId(d.id);
                                    setUploadDocType(d.doc_type);
                                    setUploadTitle(d.title);
                                  }}
                                >
                                  Replace
                                </Button>
                                {d.status !== 'VERIFIED' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    isLoading={verifyBusyId === d.id}
                                    onClick={() => handleVerifyDoc(d.id, 'VERIFIED')}
                                    leftIcon={<Check size={12} className="text-success" />}
                                  >
                                    Verify
                                  </Button>
                                )}
                                {d.status !== 'REJECTED' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setRejectDocId(d.id);
                                      setRejectRemarks('');
                                    }}
                                    leftIcon={<X size={12} className="text-error" />}
                                  >
                                    Reject
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        {rejectDocId === d.id && (
                          <div className="flex items-center gap-2 pt-1">
                            <FormInput placeholder="Rejection reason (e.g. blurry scan)" value={rejectRemarks} onChange={(e) => setRejectRemarks(e.target.value)} />
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={verifyBusyId === d.id}
                              onClick={() => handleVerifyDoc(d.id, 'REJECTED', rejectRemarks)}
                            >
                              Confirm Reject
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setRejectDocId(null)}>Cancel</Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-border dark:border-gray-800">
                <p className="font-semibold text-primary dark:text-gray-100">Generated HR Letters</p>
                {genDocs.length === 0 ? (
                  <p className="text-muted">No generated HR letters for this employee.</p>
                ) : (
                  <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
                    {genDocs.map((d) => (
                      <div key={d.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-medium flex items-center gap-1.5">
                            <FileText size={13} className="text-brand-500" /> {d.title}
                          </p>
                          <p className="text-muted font-mono">{d.doc_type} · {formatDate(d.created_at)}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          {canWrite && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                setErr(null);
                                setMsg(null);
                                try {
                                  const out = await hrDocumentsApi.resend(d.id);
                                  setMsg(`Document emailed to ${out.to}.`);
                                } catch (e2) {
                                  setErr(e2 instanceof ApiError ? e2.message : 'Unable to resend document email.');
                                }
                              }}
                            >
                              Resend Email
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => downloadGenDoc(d)} leftIcon={<Download size={13} />}>
                            PDF
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Section 9 & 10: Employment Details & Compensation */}
          {tab === 'employment_comp' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border dark:border-gray-800 p-4">
                <div><p className="text-muted">Employee ID</p><p className="font-mono mt-0.5">{emp.employee_code}</p></div>
                <div><p className="text-muted">Employment Type</p><p className="mt-0.5">{emp.employment_type ?? 'FULL_TIME'}</p></div>
                <div><p className="text-muted">Department</p><p className="mt-0.5">{emp.department_name ?? '—'}</p></div>
                <div><p className="text-muted">Designation</p><p className="mt-0.5">{emp.designation_title ?? '—'}</p></div>
                <div><p className="text-muted">Joining Date</p><p className="font-mono mt-0.5">{formatDate(emp.date_of_joining)}</p></div>
                <div><p className="text-muted">Reporting Manager</p><p className="mt-0.5">{emp.manager_name ?? '—'}</p></div>
                <div><p className="text-muted">Work Location</p><p className="mt-0.5">{emp.work_location ?? '—'}</p></div>
                <div><p className="text-muted">Notice / Shift</p><p className="font-mono mt-0.5">{emp.notice_period_days ?? 30}d · {emp.shift_name ?? 'Standard'}</p></div>
              </div>

              <div className="space-y-2">
                <p className="font-semibold text-primary dark:text-gray-100">Compensation History</p>
                {comp.length === 0 ? (
                  <p className="text-muted py-4 text-center">No compensation records yet.</p>
                ) : (
                  comp.map((c) => (
                    <div key={c.id} className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold inline-flex items-center gap-1">
                          <DollarSign size={13} className="text-brand-500" /> {formatINR(c.ctc_annual)} / yr
                        </span>
                        <StatusBadge tone={c.status === 'ACTIVE' ? 'success' : 'neutral'}>{c.status}</StatusBadge>
                      </div>
                      <div className="grid grid-cols-4 gap-2 font-mono text-muted">
                        <span>Basic: {formatINR(c.basic_salary)}</span>
                        <span>HRA: {formatINR(c.hra)}</span>
                        <span>Special: {formatINR(c.special_allowance)}</span>
                        <span>From: {formatDate(c.effective_from)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Section 11: Onboarding Checklist & Verification */}
          {tab === 'onboarding' && (
            <div className="space-y-3 text-xs">
              {progress && (
                <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Onboarding Progress ({progress.overall_percent}%)</span>
                    {canWrite && emp.status === 'ONBOARDING' && (
                      <Button size="sm" variant="secondary" isLoading={activateBusy} onClick={handleVerifyOnboarding}>
                        Verify & Activate Employee
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono text-muted">
                    <span>Profile: {progress.profile_percent}%</span>
                    <span>Docs Verified: {progress.verified_docs} · Uploaded: {progress.uploaded_docs}</span>
                    <span>Tasks Done: {progress.completed_tasks}/{progress.total_tasks}</span>
                  </div>
                </div>
              )}

              {canWrite && (
                <form onSubmit={handleAddTask} className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2">
                  <p className="font-semibold">Add Custom Onboarding Task</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <FormInput placeholder="Task title" required value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} />
                    <FormSelect
                      value={newTaskCat}
                      onChange={(e) => setNewTaskCat(e.target.value)}
                      options={[
                        { label: 'Documents', value: 'DOCUMENTS' },
                        { label: 'IT Setup', value: 'IT_SETUP' },
                        { label: 'HR Formalities', value: 'HR_FORMALITIES' },
                        { label: 'Orientation', value: 'ORIENTATION' },
                        { label: 'Other', value: 'OTHER' },
                      ]}
                    />
                    <div className="flex gap-2">
                      <FormInput type="date" value={newTaskDue} onChange={(e) => setNewTaskDue(e.target.value)} />
                      <Button type="submit" size="sm" isLoading={taskBusy} leftIcon={<Plus size={13} />}>Add</Button>
                    </div>
                  </div>
                </form>
              )}

              <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
                {tasks.map((t) => {
                  const done = t.status === 'DONE';
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!canWrite}
                      onClick={() => toggleTask(t)}
                      className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800/40 disabled:cursor-default"
                    >
                      {done ? <CheckCircle2 size={17} className="text-success shrink-0" /> : <Circle size={17} className="text-muted shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${done ? 'line-through text-muted' : 'text-primary dark:text-gray-100'}`}>{t.title}</p>
                        <p className="text-[11px] font-mono text-muted">
                          {t.category}{t.due_date ? ` · Due ${formatDate(t.due_date)}` : ''}
                        </p>
                      </div>
                      <StatusBadge tone={done ? 'success' : 'neutral'}>{t.status}</StatusBadge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 12: Career History */}
          {tab === 'career' && (
            <ol className="relative border-l-2 border-border dark:border-gray-800 ml-2.5 space-y-4">
              {timeline.map((ev) => (
                <li key={ev.id} className="ml-5 relative text-xs">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-brand-500 ring-4 ring-card dark:ring-gray-900" />
                  <p className="font-semibold text-primary dark:text-gray-100 flex items-center gap-1.5">
                    <TrendingUp size={13} className="text-brand-500" /> {ev.event_type.replace(/_/g, ' ')}
                  </p>
                  <p className="text-muted mt-0.5">
                    {ev.to_designation && `Role → ${ev.to_designation} `}
                    {ev.to_department && `Dept → ${ev.to_department} `}
                    {ev.ctc_annual && `CTC → ${formatINR(ev.ctc_annual)} `}
                    {ev.remarks && `· ${ev.remarks}`}
                  </p>
                  <p className="text-muted font-mono mt-1 flex items-center gap-1">
                    <Calendar size={11} /> {formatDate(ev.effective_date)}
                  </p>
                </li>
              ))}
            </ol>
          )}

          {tab === 'attendance' && (
            <div className="space-y-2 text-xs">
              <p className="text-muted">Last 30 days of attendance records</p>
              {attendance.length === 0 ? (
                <p className="py-6 text-center text-muted">No attendance records in the last 30 days.</p>
              ) : (
                <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
                  {attendance.map((a) => (
                    <div key={a.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-mono font-medium">{formatDate(a.work_date)}</p>
                        <p className="text-muted font-mono">
                          {a.check_in_at ? new Date(a.check_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} →{' '}
                          {a.check_out_at ? new Date(a.check_out_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} ({a.work_minutes ?? 0}m)
                        </p>
                      </div>
                      <StatusBadge tone={a.status === 'PRESENT' ? 'success' : a.status === 'HALF_DAY' ? 'warning' : 'neutral'}>
                        {a.status}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'leaves' && (
            <div className="space-y-3 text-xs">
              {balances.length === 0 ? (
                <p className="py-6 text-center text-muted">No leave balances initialized for {new Date().getFullYear()}.</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {balances.map((b) => (
                      <div key={b.leave_type_id} className="rounded-xl border border-border dark:border-gray-800 p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{b.leave_type}</span>
                          <span className="font-mono text-muted">{b.code}</span>
                        </div>
                        <p className="text-base font-mono font-semibold text-brand-600 dark:text-brand-200 mt-1">
                          {Number(b.available).toFixed(1)}d avail
                        </p>
                        <p className="text-[11px] font-mono text-muted">
                          Accrued {b.accrued} · Adj {b.adjusted} · Used {b.used}
                        </p>
                      </div>
                    ))}
                  </div>
                  {canWrite && (
                    <form onSubmit={handleAdjustLeave} className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2">
                      <p className="font-semibold">Adjust Leave Balance</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <FormSelect
                          value={adjTypeId}
                          onChange={(e) => setAdjTypeId(e.target.value)}
                          options={balances.map((b) => ({ label: `${b.leave_type} (${b.code})`, value: String(b.leave_type_id) }))}
                        />
                        <FormInput type="number" step="0.5" placeholder="+/- Days" required value={adjDays} onChange={(e) => setAdjDays(e.target.value)} />
                        <FormInput placeholder="Reason" required value={adjReason} onChange={(e) => setAdjReason(e.target.value)} />
                      </div>
                      <Button type="submit" size="sm" variant="secondary" isLoading={adjBusy}>Apply Adjustment</Button>
                    </form>
                  )}
                </>
              )}
            </div>
          )}

          {tab === 'assets' && (
            <div className="space-y-3 text-xs">
              {allocations.length === 0 ? (
                <p className="py-6 text-center text-muted">No assets ever allocated to this employee.</p>
              ) : (
                <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
                  {allocations.map((a) => (
                    <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium flex items-center gap-1.5">
                          <Laptop size={13} className="text-brand-500" /> {a.name ?? a.asset_tag}
                        </p>
                        <p className="text-muted font-mono">
                          {a.asset_tag} · Allocated {formatDate(a.allocated_on)} {a.returned_on ? `· Returned ${formatDate(a.returned_on)}` : ''}
                        </p>
                      </div>
                      {!a.returned_on && canWrite ? (
                        <Button size="sm" variant="outline" onClick={() => handleReturnAsset(a.id)}>
                          Mark Returned
                        </Button>
                      ) : (
                        <StatusBadge tone={a.returned_on ? 'neutral' : 'brand'}>{a.returned_on ? 'RETURNED' : 'IN USE'}</StatusBadge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </SlideOverDrawer>
  );
}
