import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Check, ClipboardCheck, Edit2, Plus, UserCheck, Users, X } from 'lucide-react';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  FormInput,
  FormSelect,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiError } from '@/lib/api';
import { hrEmployeesApi, orgApi } from '@/lib/hrApi';
import type {
  DepartmentRow,
  DesignationRow,
  EmployeeRow,
  OnboardingDashboardResponse,
  ResignationRow,
} from '@/types/hr';
import { formatDate, getInitials } from '@/utils/format';
import { AddEmployeeModal } from './AddEmployeeModal';
import { EmployeeProfileDrawer } from './EmployeeProfileDrawer';
import { LifecycleModals, type LifecycleModalKind } from './LifecycleModals';

export function EmployeesPage() {
  const { role } = useAuth();
  const canWrite = role === 'HR';

  const [tab, setTab] = useState<'directory' | 'onboarding' | 'resignations'>('directory');
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [onboardingDash, setOnboardingDash] = useState<OnboardingDashboardResponse | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [resignStatusFilter, setResignStatusFilter] = useState('');

  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [designations, setDesignations] = useState<DesignationRow[]>([]);
  const [resignations, setResignations] = useState<ResignationRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editEmp, setEditEmp] = useState<EmployeeRow | null>(null);
  const [editFirst, setEditFirst] = useState('');
  const [editLast, setEditLast] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editNotice, setEditNotice] = useState('30');
  const [editBankName, setEditBankName] = useState('');
  const [editBankAcc, setEditBankAcc] = useState('');
  const [editIfsc, setEditIfsc] = useState('');
  const [editPan, setEditPan] = useState('');
  const [editUan, setEditUan] = useState('');
  const [editPersonalEmail, setEditPersonalEmail] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editEmergName, setEditEmergName] = useState('');
  const [editEmergRel, setEditEmergRel] = useState('');
  const [editEmergPhone, setEditEmergPhone] = useState('');
  const [editAadhaar, setEditAadhaar] = useState('');
  const [editTaxRegime, setEditTaxRegime] = useState<'NEW' | 'OLD'>('NEW');
  const [editAccHolder, setEditAccHolder] = useState('');
  const [editEsicNo, setEditEsicNo] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  const [fileResignEmp, setFileResignEmp] = useState<EmployeeRow | null>(null);
  const [fileResignEmpId, setFileResignEmpId] = useState('');
  const [fileResignCat, setFileResignCat] = useState('OTHER');
  const [fileResignLwd, setFileResignLwd] = useState('');
  const [fileResignReason, setFileResignReason] = useState('');
  const [fileResignOpen, setFileResignOpen] = useState(false);

  const [selectedEmpId, setSelectedEmpId] = useState<number | null>(null);
  const [modalAction, setModalAction] = useState<{ kind: LifecycleModalKind; emp: EmployeeRow | null }>({ kind: null, emp: null });
  const [resignTarget, setResignTarget] = useState<{ row: ResignationRow; decision: 'ACCEPTED' | 'REJECTED' } | null>(null);
  const [resignRemarks, setResignRemarks] = useState('');
  const [resignApprovedLwd, setResignApprovedLwd] = useState('');
  const [resignNoticeWaived, setResignNoticeWaived] = useState(false);
  const [resignBusy, setResignBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [empRes, depts, desgs, resg, onbDash] = await Promise.all([
        hrEmployeesApi.list({
          page,
          limit: 15,
          q: debouncedQuery || undefined,
          status: statusFilter || undefined,
        }),
        orgApi.departments(),
        orgApi.designations(),
        hrEmployeesApi.resignations(resignStatusFilter || undefined),
        hrEmployeesApi.onboardingDashboard().catch(() => null),
      ]);
      setEmployees(empRes.data);
      setTotal(empRes.meta.total);
      setDepartments(depts);
      setDesignations(desgs);
      setResignations(resg);
      setOnboardingDash(onbDash);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load employees.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQuery, statusFilter, resignStatusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openEditEmployee = async (emp: EmployeeRow) => {
    const full = await hrEmployeesApi.get(emp.id).catch(() => emp);
    setEditEmp(full);
    setEditFirst(full.first_name);
    setEditLast(full.last_name);
    setEditPhone(full.phone ?? '');
    setEditLocation(full.work_location ?? '');
    setEditNotice(String(full.notice_period_days ?? 30));
    setEditBankName(full.bank_name ?? '');
    setEditBankAcc(full.bank_account_no ?? '');
    setEditIfsc(full.ifsc_code ?? '');
    setEditPan(full.pan_number ?? '');
    setEditUan(full.uan_number ?? '');
    setEditPersonalEmail(full.personal_email ?? '');
    setEditDob(full.date_of_birth ? String(full.date_of_birth).slice(0, 10) : '');
    setEditEmergName(full.emergency_contact_name ?? '');
    setEditEmergRel(full.emergency_contact_relation ?? '');
    setEditEmergPhone(full.emergency_contact_phone ?? '');
    setEditAadhaar(full.aadhaar_number ?? '');
    setEditTaxRegime((full.tax_regime as 'NEW' | 'OLD') ?? 'NEW');
    setEditAccHolder(full.bank_account_holder ?? '');
    setEditEsicNo(full.esic_number ?? '');
  };

  const saveEditEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (!editEmp) return;
    setEditBusy(true);
    setError(null);
    try {
      await hrEmployeesApi.update(editEmp.id, {
        first_name: editFirst.trim(),
        last_name: editLast.trim(),
        phone: editPhone.trim() || undefined,
        personal_email: editPersonalEmail.trim() || null,
        date_of_birth: editDob || null,
        work_location: editLocation.trim() || undefined,
        notice_period_days: Number(editNotice || 30),
        emergency_contact_name: editEmergName.trim() || null,
        emergency_contact_relation: editEmergRel.trim() || null,
        emergency_contact_phone: editEmergPhone.trim() || null,
        bank_account_holder: editAccHolder.trim() || null,
        bank_name: editBankName.trim() || undefined,
        bank_account_no: editBankAcc.trim() || undefined,
        ifsc_code: editIfsc.trim() || undefined,
        pan_number: editPan.trim() || undefined,
        aadhaar_number: editAadhaar.trim() || null,
        tax_regime: editTaxRegime,
        uan_number: editUan.trim() || undefined,
        esic_number: editEsicNo.trim() || null,
      });
      setEditEmp(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update employee.');
    } finally {
      setEditBusy(false);
    }
  };

  const openFileResign = (emp?: EmployeeRow) => {
    setFileResignEmp(emp ?? null);
    setFileResignEmpId(emp ? String(emp.id) : String(employees[0]?.id ?? ''));
    setFileResignCat('OTHER');
    setFileResignLwd('');
    setFileResignReason('');
    setFileResignOpen(true);
  };

  const submitFileResign = async (e: FormEvent) => {
    e.preventDefault();
    const targetId = fileResignEmp?.id ?? Number(fileResignEmpId);
    if (!targetId) return;
    setResignBusy(true);
    setError(null);
    try {
      await hrEmployeesApi.fileResignation(targetId, {
        reason_category: fileResignCat,
        requested_last_working_day: fileResignLwd || undefined,
        reason: fileResignReason.trim() || undefined,
      });
      setFileResignOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to file resignation.');
    } finally {
      setResignBusy(false);
    }
  };

  const decideResignation = async () => {
    if (!resignTarget) return;
    setResignBusy(true);
    try {
      await hrEmployeesApi.decideResignation(resignTarget.row.id, {
        decision: resignTarget.decision,
        approved_last_working_day: resignTarget.decision === 'ACCEPTED' && resignApprovedLwd ? resignApprovedLwd : undefined,
        notice_waived: resignTarget.decision === 'ACCEPTED' ? resignNoticeWaived : undefined,
        remarks: resignRemarks.trim() || undefined,
      });
      setResignTarget(null);
      setResignRemarks('');
      setResignApprovedLwd('');
      setResignNoticeWaived(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update resignation.');
    } finally {
      setResignBusy(false);
    }
  };

  const empCols: Column<EmployeeRow>[] = [
    {
      key: 'first_name',
      header: 'Employee',
      sortable: true,
      render: (e) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-brand-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {getInitials(`${e.first_name} ${e.last_name}`)}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary dark:text-gray-100 truncate">{e.first_name} {e.last_name}</p>
            <p className="text-xs font-mono text-muted truncate">{e.employee_code} · {e.work_email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'department_name',
      header: 'Department & Role',
      render: (e) => (
        <div className="text-xs">
          <p className="text-primary dark:text-gray-200 font-medium">{e.designation_title ?? '—'}</p>
          <p className="text-muted">{e.department_name ?? 'Unassigned'}</p>
        </div>
      ),
    },
    {
      key: 'date_of_joining',
      header: 'Joined',
      render: (e) => <span className="font-mono text-xs text-muted">{formatDate(e.date_of_joining)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) => (
        <StatusBadge
          tone={e.status === 'ACTIVE' ? 'success' : e.status === 'ON_NOTICE' ? 'warning' : e.status === 'ONBOARDING' ? 'info' : 'neutral'}
          dot={e.status === 'ON_NOTICE'}
        >
          {e.status}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (e) => (
        <div className="flex justify-end gap-1.5" onClick={(ev) => ev.stopPropagation()}>
          {canWrite && (
            <Button size="sm" variant="ghost" onClick={() => openEditEmployee(e)} title="Edit Employee">
              <Edit2 size={13} />
            </Button>
          )}
          {!['ACTIVE', 'ONBOARDING'].includes(e.status) && (
            <Button size="sm" variant="outline" onClick={() => setModalAction({ kind: 'fnf', emp: e })}>
              FnF
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSelectedEmpId(e.id)}>
            Profile →
          </Button>
        </div>
      ),
    },
  ];

  type OnboardingDashRow = OnboardingDashboardResponse['employees'][number];
  const onboardingCols: Column<OnboardingDashRow>[] = [
    {
      key: 'first_name',
      header: 'Employee',
      render: (e) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{e.first_name} {e.last_name}</p>
          <p className="text-xs font-mono text-muted">{e.employee_code} · {e.department_name ?? 'No dept'} · {e.designation_title ?? 'Unassigned'}</p>
        </div>
      ),
    },
    {
      key: 'date_of_joining',
      header: 'Joining',
      render: (e) => <span className="font-mono text-xs text-muted">{formatDate(e.date_of_joining)}</span>,
    },
    {
      key: 'profile',
      header: 'Profile & Docs',
      render: (e) => (
        <div className="text-xs font-mono space-y-0.5">
          <p>Profile {e.progress.profile_percent}% · Tasks {e.progress.completed_tasks}/{e.progress.total_tasks}</p>
          <p className="text-muted">
            Docs: {e.progress.verified_docs} verified · {e.progress.pending_verification_docs} awaiting · {e.progress.rejected_docs} rejected
          </p>
        </div>
      ),
    },
    {
      key: 'progress',
      header: 'Progress',
      render: (e) => (
        <div className="flex items-center gap-2">
          <div className="w-20 h-2 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
            <div className="h-full bg-brand-500" style={{ width: `${e.progress.overall_percent}%` }} />
          </div>
          <span className="text-xs font-mono font-semibold">{e.progress.overall_percent}%</span>
        </div>
      ),
    },
    {
      key: 'onboarding_submitted_at',
      header: 'Portal',
      render: (e) => (
        <StatusBadge tone={e.onboarding_submitted_at ? 'success' : 'warning'}>
          {e.onboarding_submitted_at ? 'Submitted' : 'Pending Employee'}
        </StatusBadge>
      ),
    },
    {
      key: 'id',
      header: '',
      align: 'right',
      render: (e) => (
        <div className="flex justify-end gap-1.5" onClick={(ev) => ev.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => setSelectedEmpId(e.id)}>
            Review Docs →
          </Button>
        </div>
      ),
    },
  ];

  const resignCols: Column<ResignationRow>[] = [
    {
      key: 'first_name',
      header: 'Employee',
      render: (r) => (
        <div>
          <p className="font-medium">{r.first_name} {r.last_name}</p>
          <p className="text-xs font-mono text-muted">{r.employee_code} · {r.reason_category}</p>
        </div>
      ),
    },
    {
      key: 'last_working_day',
      header: 'LWD & Notice',
      render: (r) => (
        <div className="text-xs font-mono">
          <p>{formatDate(r.last_working_day)}</p>
          {r.notice_days_remaining != null && (
            <p className="text-warning-600 dark:text-warning-100">{r.notice_days_remaining}d left</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge tone={r.status === 'ACCEPTED' ? 'warning' : r.status === 'PENDING' ? 'info' : 'neutral'}>{r.status}</StatusBadge>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) =>
        canWrite && r.status === 'PENDING' ? (
          <div className="flex justify-end gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setResignApprovedLwd(r.last_working_day ? String(r.last_working_day).slice(0, 10) : '');
                setResignNoticeWaived(false);
                setResignTarget({ row: r, decision: 'ACCEPTED' });
              }}
              leftIcon={<Check size={13} className="text-success" />}
            >
              Accept
            </Button>
            <Button size="sm" variant="outline" onClick={() => setResignTarget({ row: r, decision: 'REJECTED' })} leftIcon={<X size={13} className="text-error" />}>
              Reject
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Employees & Lifecycle</h1>
          <p className="text-sm text-muted mt-0.5">Directory, encrypted KYC/bank details, onboarding, resignations, and FnF.</p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => openFileResign()}>
              File Resignation
            </Button>
            <Button leftIcon={<Plus size={16} />} onClick={() => setAddOpen(true)}>
              Add Employee
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:bg-success-700/20 px-4 py-3 flex items-center justify-between gap-2 text-xs text-success-700 dark:text-success-100">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold">Dismiss</button>
        </div>
      )}

      <div className="flex items-center gap-2 border-b border-border dark:border-gray-800">
        <button
          type="button"
          onClick={() => setTab('directory')}
          className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === 'directory' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
          }`}
        >
          <Users size={15} /> Directory ({total})
        </button>
        <button
          type="button"
          onClick={() => setTab('onboarding')}
          className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === 'onboarding' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
          }`}
        >
          <ClipboardCheck size={15} /> Onboarding Tracker ({onboardingDash?.summary.onboarding_count ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('resignations')}
          className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === 'resignations' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
          }`}
        >
          <UserCheck size={15} /> Resignations & Notice ({resignations.filter((r) => ['PENDING', 'ACCEPTED'].includes(r.status)).length})
        </button>
      </div>

      {tab === 'directory' ? (
        <Card
          padded={false}
          title="Employee Directory"
          action={
            <div className="w-40">
              <FormSelect
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                options={[
                  { label: 'All statuses', value: '' },
                  { label: 'ACTIVE', value: 'ACTIVE' },
                  { label: 'ONBOARDING', value: 'ONBOARDING' },
                  { label: 'ON_NOTICE', value: 'ON_NOTICE' },
                  { label: 'RESIGNED', value: 'RESIGNED' },
                  { label: 'TERMINATED', value: 'TERMINATED' },
                ]}
              />
            </div>
          }
        >
          <DataTable
            columns={empCols}
            rows={employees}
            rowKey={(e) => String(e.id)}
            onRowClick={(e) => setSelectedEmpId(e.id)}
            loading={loading}
            searchQuery={query}
            onSearchChange={(q) => {
              setPage(1);
              setQuery(q);
            }}
            searchPlaceholder="Search name, code, or email…"
            pagination={{ page, limit: 15, total, onPageChange: setPage }}
            emptyState={<EmptyState title="No employees found" description="Add your first employee or convert an accepted offer." />}
          />
        </Card>
      ) : tab === 'onboarding' ? (
        <div className="space-y-4">
          {onboardingDash && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card>
                <p className="text-xs text-muted">Active Onboarding</p>
                <p className="text-2xl font-semibold font-mono mt-1">{onboardingDash.summary.onboarding_count}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Submitted by Employee</p>
                <p className="text-2xl font-semibold font-mono mt-1">{onboardingDash.summary.submitted_count}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Docs Awaiting Verification</p>
                <p className="text-2xl font-semibold font-mono mt-1">{onboardingDash.summary.pending_verification_docs}</p>
              </Card>
              <Card>
                <p className="text-xs text-muted">Average Progress</p>
                <p className="text-2xl font-semibold font-mono mt-1">{onboardingDash.summary.average_progress}%</p>
              </Card>
            </div>
          )}
          <Card padded={false} title="Employee Onboarding Progress" subtitle="Track pending employee submissions, document verification, and activation readiness">
            <DataTable
              columns={onboardingCols}
              rows={onboardingDash?.employees ?? []}
              rowKey={(e) => String(e.id)}
              onRowClick={(e) => setSelectedEmpId(e.id)}
              loading={loading}
              emptyState={<EmptyState title="No active onboarding employees" description="Converted hires and ONBOARDING employees appear here." />}
            />
          </Card>
        </div>
      ) : (
        <Card
          padded={false}
          title="Resignation Queue"
          subtitle="Notice period countdowns and HR decisions"
          action={
            <div className="w-40">
              <FormSelect
                value={resignStatusFilter}
                onChange={(e) => setResignStatusFilter(e.target.value)}
                options={[
                  { label: 'All statuses', value: '' },
                  { label: 'PENDING', value: 'PENDING' },
                  { label: 'ACCEPTED', value: 'ACCEPTED' },
                  { label: 'REJECTED', value: 'REJECTED' },
                  { label: 'WITHDRAWN', value: 'WITHDRAWN' },
                ]}
              />
            </div>
          }
        >
          <DataTable
            columns={resignCols}
            rows={resignations}
            rowKey={(r) => String(r.id)}
            loading={loading}
            emptyState={<EmptyState title="No resignations" />}
          />
        </Card>
      )}

      <AddEmployeeModal
        open={addOpen}
        departments={departments}
        designations={designations}
        managers={employees}
        onClose={() => setAddOpen(false)}
        onCreated={(msg) => {
          if (msg) setNotice(msg);
          void load();
        }}
      />

      <EmployeeProfileDrawer
        employeeId={selectedEmpId}
        canWrite={canWrite}
        onClose={() => setSelectedEmpId(null)}
        onOpenAction={(kind, emp) => setModalAction({ kind, emp })}
        onEdit={(emp) => openEditEmployee(emp)}
        onFileResignation={(emp) => openFileResign(emp)}
        onUpdated={load}
      />

      <LifecycleModals
        kind={modalAction.kind}
        employee={modalAction.emp}
        departments={departments}
        designations={designations}
        onClose={() => setModalAction({ kind: null, emp: null })}
        onSuccess={load}
      />

      {editEmp && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setEditEmp(null)} />
          <form onSubmit={saveEditEmployee} className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Edit Employee Profile</h3>
                <p className="text-xs text-muted">{editEmp.employee_code} · {editEmp.work_email}</p>
              </div>
              <button type="button" onClick={() => setEditEmp(null)} className="text-muted"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="First Name" required value={editFirst} onChange={(e) => setEditFirst(e.target.value)} />
              <FormInput label="Last Name" required value={editLast} onChange={(e) => setEditLast(e.target.value)} />
              <FormInput label="Phone" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
              <FormInput label="Personal Email" type="email" value={editPersonalEmail} onChange={(e) => setEditPersonalEmail(e.target.value)} />
              <FormInput label="Date of Birth" type="date" value={editDob} onChange={(e) => setEditDob(e.target.value)} />
              <FormInput label="Work Location" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} />
              <FormInput label="Notice Period (Days)" type="number" min={0} max={365} value={editNotice} onChange={(e) => setEditNotice(e.target.value)} />
              <FormSelect
                label="Tax Regime"
                value={editTaxRegime}
                onChange={(e) => setEditTaxRegime(e.target.value as 'NEW' | 'OLD')}
                options={[{ label: 'New Tax Regime', value: 'NEW' }, { label: 'Old Tax Regime', value: 'OLD' }]}
              />
              <FormInput label="Emergency Contact Name" value={editEmergName} onChange={(e) => setEditEmergName(e.target.value)} />
              <FormInput label="Emergency Relation" value={editEmergRel} onChange={(e) => setEditEmergRel(e.target.value)} />
              <FormInput label="Emergency Phone" value={editEmergPhone} onChange={(e) => setEditEmergPhone(e.target.value)} />
              <FormInput label="Account Holder Name" value={editAccHolder} onChange={(e) => setEditAccHolder(e.target.value)} />
              <FormInput label="Bank Name" value={editBankName} onChange={(e) => setEditBankName(e.target.value)} />
              <FormInput label="Bank Account No" value={editBankAcc} onChange={(e) => setEditBankAcc(e.target.value)} />
              <FormInput label="IFSC Code" value={editIfsc} onChange={(e) => setEditIfsc(e.target.value)} />
              <FormInput label="PAN Number" value={editPan} onChange={(e) => setEditPan(e.target.value)} />
              <FormInput label="Aadhaar Number" value={editAadhaar} onChange={(e) => setEditAadhaar(e.target.value)} />
              <FormInput label="UAN Number" value={editUan} onChange={(e) => setEditUan(e.target.value)} />
              <FormInput label="ESIC Number" value={editEsicNo} onChange={(e) => setEditEsicNo(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditEmp(null)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={editBusy}>Save Changes</Button>
            </div>
          </form>
        </div>
      )}

      {fileResignOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setFileResignOpen(false)} />
          <form onSubmit={submitFileResign} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">File Employee Resignation</h3>
              <button type="button" onClick={() => setFileResignOpen(false)} className="text-muted"><X size={18} /></button>
            </div>
            {!fileResignEmp && (
              <FormSelect
                label="Employee"
                required
                value={fileResignEmpId}
                onChange={(e) => setFileResignEmpId(e.target.value)}
                options={employees.filter((e) => ['ACTIVE', 'ONBOARDING'].includes(e.status)).map((e) => ({
                  label: `${e.first_name} ${e.last_name} (${e.employee_code})`,
                  value: String(e.id),
                }))}
              />
            )}
            <FormSelect
              label="Reason Category"
              value={fileResignCat}
              onChange={(e) => setFileResignCat(e.target.value)}
              options={[
                { label: 'Better Opportunity', value: 'BETTER_OPPORTUNITY' },
                { label: 'Personal', value: 'PERSONAL' },
                { label: 'Relocation', value: 'RELOCATION' },
                { label: 'Higher Studies', value: 'HIGHER_STUDIES' },
                { label: 'Compensation', value: 'COMPENSATION' },
                { label: 'Health', value: 'HEALTH' },
                { label: 'Other', value: 'OTHER' },
              ]}
            />
            <FormInput label="Requested Last Working Day" type="date" value={fileResignLwd} onChange={(e) => setFileResignLwd(e.target.value)} />
            <FormInput label="Reason / Notes" value={fileResignReason} onChange={(e) => setFileResignReason(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setFileResignOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={resignBusy}>Submit Resignation</Button>
            </div>
          </form>
        </div>
      )}

      {resignTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setResignTarget(null)} />
          <div className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">
              {resignTarget.decision === 'ACCEPTED' ? 'Accept Resignation' : 'Reject Resignation'}
            </h3>
            {resignTarget.decision === 'ACCEPTED' && (
              <>
                <FormInput label="Approved Last Working Day" type="date" value={resignApprovedLwd} onChange={(e) => setResignApprovedLwd(e.target.value)} />
                <label className="flex items-center gap-2 text-xs text-primary dark:text-gray-200">
                  <input type="checkbox" checked={resignNoticeWaived} onChange={(e) => setResignNoticeWaived(e.target.checked)} />
                  Waive Notice Period Recovery
                </label>
              </>
            )}
            <FormInput label="HR Remarks" value={resignRemarks} onChange={(e) => setResignRemarks(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setResignTarget(null)}>Cancel</Button>
              <Button variant={resignTarget.decision === 'ACCEPTED' ? 'secondary' : 'danger'} isLoading={resignBusy} onClick={decideResignation}>
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
