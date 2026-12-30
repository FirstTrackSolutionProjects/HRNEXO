import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Edit2,
  ExternalLink,
  Link2,
  Plus,
  Send,
  Share2,
  Users,
  X,
} from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, SlideOverDrawer, StatusBadge, type Column } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiError } from '@/lib/api';
import { hrEmployeesApi, hrRecruitmentApi, orgApi } from '@/lib/hrApi';
import type { CandidateRow } from '@/types';
import type { CandidateDetailResponse, DepartmentRow, DesignationRow, EmployeeRow, JobRequisitionRow } from '@/types/hr';
import { formatDate, getInitials } from '@/utils/format';
import { CandidateDrawer } from '@/pages/hr/recruitment/CandidateDrawer';
import { RecruitmentActionModals, type RecActionKind } from '@/pages/hr/recruitment/RecruitmentActionModals';

const jobTone: Record<JobRequisitionRow['status'], 'neutral' | 'warning' | 'success' | 'info' | 'error'> = {
  DRAFT: 'neutral',
  PENDING_APPROVAL: 'warning',
  OPEN: 'success',
  ON_HOLD: 'info',
  FILLED: 'success',
  CLOSED: 'neutral',
  CANCELLED: 'error',
};

const SHARE_CHANNELS = [
  { key: 'OTHER', label: 'Direct Link' },
  { key: 'LINKEDIN', label: 'LinkedIn' },
  { key: 'NAUKRI', label: 'Naukri' },
  { key: 'WHATSAPP', label: 'WhatsApp' },
  { key: 'CAREERS_PAGE', label: 'Careers Link' },
] as const;

export function ManagerRequisitionsPage() {
  const [tab, setTab] = useState<'jobs' | 'candidates'>('jobs');
  const [jobs, setJobs] = useState<JobRequisitionRow[]>([]);
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [candTotal, setCandTotal] = useState(0);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [designations, setDesignations] = useState<DesignationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [copiedJobId, setCopiedJobId] = useState<number | null>(null);
  const [shareJob, setShareJob] = useState<JobRequisitionRow | null>(null);
  const [shareCopiedKey, setShareCopiedKey] = useState<string | null>(null);
  const [detailJob, setDetailJob] = useState<JobRequisitionRow & { description?: string | null; skills?: string | null; designation_title?: string | null } | null>(null);

  // Scoped Candidate filters
  const [candPage, setCandPage] = useState(1);
  const [candQuery, setCandQuery] = useState('');
  const debouncedQuery = useDebounce(candQuery, 300);
  const [jobFilter, setJobFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [selectedCandId, setSelectedCandId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ kind: RecActionKind; detail?: CandidateDetailResponse }>({ kind: null });

  // Draft Job modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JobRequisitionRow | null>(null);
  const [title, setTitle] = useState('');
  const [deptId, setDeptId] = useState('');
  const [desgId, setDesgId] = useState('');
  const [openings, setOpenings] = useState('1');
  const [deadline, setDeadline] = useState('');
  const [empType, setEmpType] = useState('FULL_TIME');
  const [location, setLocation] = useState('');
  const [expMin, setExpMin] = useState('');
  const [expMax, setExpMax] = useState('');
  const [skills, setSkills] = useState('');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [jobRes, candRes, depts, desgs, emps] = await Promise.all([
        hrRecruitmentApi.jobs({ page: 1, limit: 100 }),
        hrRecruitmentApi.candidates({
          page: candPage,
          limit: 15,
          job_id: jobFilter ? Number(jobFilter) : undefined,
          stage: stageFilter || undefined,
          source: sourceFilter || undefined,
          q: debouncedQuery || undefined,
        }),
        orgApi.departments(),
        orgApi.designations(),
        hrEmployeesApi.list({ page: 1, limit: 100, status: 'ACTIVE' }).catch(() => ({ data: [] as EmployeeRow[] })),
      ]);
      setJobs(jobRes.data);
      setCandidates(candRes.data);
      setCandTotal(candRes.meta.total);
      setDepartments(depts);
      setDesignations(desgs);
      setEmployees(emps.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load hiring requisitions.');
    } finally {
      setLoading(false);
    }
  }, [candPage, jobFilter, stageFilter, sourceFilter, debouncedQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCopyApplyLink = async (j: JobRequisitionRow) => {
    setError(null);
    try {
      let token = j.apply_token;
      if (!token) {
        const res = await hrRecruitmentApi.generateApplicationLink(j.id);
        token = res.apply_token;
        await load();
      }
      await navigator.clipboard.writeText(`${window.location.origin}/apply/${token}`);
      setCopiedJobId(j.id);
      setTimeout(() => setCopiedJobId(null), 2000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to copy application link.');
    }
  };

  const handleShareOpen = async (j: JobRequisitionRow) => {
    setError(null);
    try {
      if (!j.apply_token) {
        const res = await hrRecruitmentApi.generateApplicationLink(j.id);
        setShareJob({ ...j, apply_token: res.apply_token });
        await load();
      } else {
        setShareJob(j);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to generate application link.');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDeptId('');
    setDesgId('');
    setOpenings('1');
    setDeadline('');
    setEmpType('FULL_TIME');
    setLocation('');
    setExpMin('');
    setExpMax('');
    setSkills('');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = async (j: JobRequisitionRow) => {
    const det = await hrRecruitmentApi.jobDetail(j.id);
    const full = det.job as JobRequisitionRow & {
      skills?: string;
      description?: string;
      experience_min_years?: number;
      experience_max_years?: number;
    };
    setEditing(j);
    setTitle(full.title);
    setDeptId(full.department_id ? String(full.department_id) : '');
    setDesgId(full.designation_id ? String(full.designation_id) : '');
    setOpenings(String(full.openings));
    setDeadline(full.application_deadline ? String(full.application_deadline).slice(0, 10) : '');
    setEmpType(full.employment_type);
    setLocation(full.work_location ?? '');
    setExpMin(full.experience_min_years != null ? String(full.experience_min_years) : '');
    setExpMax(full.experience_max_years != null ? String(full.experience_max_years) : '');
    setSkills(full.skills ?? '');
    setDescription(full.description ?? '');
    setModalOpen(true);
  };

  const saveRequisition = async (e: FormEvent) => {
    e.preventDefault();
    setBusyId(-1);
    setError(null);
    setMsg(null);
    const payload = {
      title: title.trim(),
      department_id: deptId ? Number(deptId) : undefined,
      designation_id: desgId ? Number(desgId) : undefined,
      openings: Number(openings) || 1,
      application_deadline: deadline || undefined,
      employment_type: empType,
      work_location: location.trim() || undefined,
      experience_min_years: expMin ? Number(expMin) : undefined,
      experience_max_years: expMax ? Number(expMax) : undefined,
      skills: skills.trim() || undefined,
      description: description.trim() || undefined,
    };
    try {
      if (editing) {
        await hrRecruitmentApi.updateJob(editing.id, payload);
        setMsg(`Updated draft requisition ${editing.job_code}.`);
      } else {
        await hrRecruitmentApi.createJob(payload);
        setMsg('Created draft job requisition. Submit it when ready for Company Admin approval.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save requisition.');
    } finally {
      setBusyId(null);
    }
  };

  const submitForApproval = async (j: JobRequisitionRow) => {
    setBusyId(j.id);
    setError(null);
    setMsg(null);
    try {
      await hrRecruitmentApi.submitJob(j.id);
      setMsg(`Requisition ${j.job_code} submitted for Company Admin approval.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit requisition.');
    } finally {
      setBusyId(null);
    }
  };

  const jobCols: Column<JobRequisitionRow>[] = [
    {
      key: 'title',
      header: 'Requisition',
      render: (j) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{j.title}</p>
          <p className="text-xs font-mono text-muted">
            {j.job_code} · {j.department_name ?? 'My Dept'} · {j.work_location ?? 'Remote'}
          </p>
        </div>
      ),
    },
    {
      key: 'openings',
      header: 'Filled / Open',
      align: 'center',
      render: (j) => <span className="font-mono text-xs">{j.filled_count}/{j.openings}</span>,
    },
    {
      key: 'applications_count',
      header: 'Applications Limit',
      align: 'center',
      render: (j) => (
        <span className="font-mono text-xs">{j.applications_count ?? j.candidate_count ?? 0}/{j.max_applications ?? 200}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (j) => <StatusBadge tone={jobTone[j.status]}>{j.status.replace(/_/g, ' ')}</StatusBadge>,
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (j) => <span className="font-mono text-xs text-muted">{formatDate(j.created_at)}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (j) => (
        <div className="flex flex-wrap justify-end gap-1.5" onClick={(ev) => ev.stopPropagation()}>
          {j.status === 'DRAFT' && (
            <>
              <Button size="sm" variant="ghost" onClick={() => openEdit(j)} title="Edit Draft">
                <Edit2 size={13} />
              </Button>
              <Button size="sm" variant="secondary" isLoading={busyId === j.id} onClick={() => submitForApproval(j)} leftIcon={<Send size={12} />}>
                Submit for Approval
              </Button>
            </>
          )}
          {j.status === 'OPEN' && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleCopyApplyLink(j)}
                leftIcon={copiedJobId === j.id ? <Check size={12} /> : <Copy size={12} />}
              >
                {copiedJobId === j.id ? 'Copied!' : 'Copy Application Link'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => handleShareOpen(j)} title="Share Link">
                <Share2 size={13} />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const candCols: Column<CandidateRow>[] = [
    {
      key: 'full_name',
      header: 'Candidate',
      render: (c) => (
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-brand-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {getInitials(c.full_name)}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary dark:text-gray-100 truncate">{c.full_name}</p>
            <p className="text-[11px] font-mono text-muted truncate">{c.application_ref ?? c.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'job_title', header: 'Role' },
    {
      key: 'source',
      header: 'Source',
      render: (c) => <span className="text-xs text-muted">{c.source.replace(/_/g, ' ')}</span>,
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (c) => (
        <StatusBadge tone={c.stage === 'HIRED' || c.stage === 'OFFER' || c.stage === 'OFFERED' ? 'success' : c.stage === 'REJECTED' ? 'error' : 'brand'}>
          {c.stage.replace(/_/g, ' ')}
        </StatusBadge>
      ),
    },
    { key: 'created_at', header: 'Applied', render: (c) => <span className="font-mono text-xs text-muted">{formatDate(c.created_at)}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Hiring Requisitions</h1>
          <p className="text-sm text-muted mt-0.5">Create team hiring requests, share approved application links, and review department candidates.</p>
        </div>
        <Button leftIcon={<Plus size={16} />} onClick={openCreate}>
          Create Job
        </Button>
      </div>

      <div className="rounded-xl border border-border dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/50 px-4 py-2.5 text-xs text-muted">
        Manager Permissions: you can create and edit <strong>DRAFT</strong> requisitions for your department, submit for <strong>Company Admin</strong> approval, copy/share approved job application links, and review/interview candidates on your team requisitions. Offers, application limits, publishing, and closing remain HR/Admin-controlled.
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:bg-success-700/20 px-4 py-3 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} /> <span>{msg}</span>
        </div>
      )}

      <div className="flex items-center gap-2 border-b border-border dark:border-gray-800">
        <button
          type="button"
          onClick={() => setTab('jobs')}
          className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === 'jobs' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
          }`}
        >
          <Briefcase size={15} /> My Department Requisitions ({jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('candidates')}
          className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === 'candidates' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
          }`}
        >
          <Users size={15} /> Permitted Candidates ({candTotal})
        </button>
      </div>

      {tab === 'jobs' ? (
        <Card padded={false} title="Department & Requested Requisitions" subtitle={`${jobs.length} requisition(s)`}>
          <DataTable
            columns={jobCols}
            rows={jobs}
            rowKey={(j) => String(j.id)}
            onRowClick={async (j) => {
              const det = await hrRecruitmentApi.jobDetail(j.id);
              setDetailJob(det.job);
            }}
            loading={loading}
            emptyState={<EmptyState icon={<Briefcase size={20} />} title="No requisitions yet" description="Create a hiring requisition for your department." />}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <FormInput
                label="Search Candidates"
                placeholder="Name, email, phone, skills..."
                value={candQuery}
                onChange={(e) => { setCandPage(1); setCandQuery(e.target.value); }}
              />
              <FormSelect
                label="Job Requisition"
                value={jobFilter}
                onChange={(e) => { setCandPage(1); setJobFilter(e.target.value); }}
                options={[{ label: 'All Permitted Jobs', value: '' }, ...jobs.map((j) => ({ label: `${j.job_code} — ${j.title}`, value: String(j.id) }))]}
              />
              <FormSelect
                label="Stage"
                value={stageFilter}
                onChange={(e) => { setCandPage(1); setStageFilter(e.target.value); }}
                options={[
                  { label: 'All Stages', value: '' },
                  { label: 'APPLIED', value: 'APPLIED' },
                  { label: 'SCREENING', value: 'SCREENING' },
                  { label: 'INTERVIEW', value: 'INTERVIEW' },
                  { label: 'INTERVIEW_SCHEDULED', value: 'INTERVIEW_SCHEDULED' },
                  { label: 'FEEDBACK_RECEIVED', value: 'FEEDBACK_RECEIVED' },
                  { label: 'OFFERED', value: 'OFFERED' },
                  { label: 'REJECTED', value: 'REJECTED' },
                  { label: 'HIRED', value: 'HIRED' },
                ]}
              />
              <FormSelect
                label="Source"
                value={sourceFilter}
                onChange={(e) => { setCandPage(1); setSourceFilter(e.target.value); }}
                options={[
                  { label: 'All Sources', value: '' },
                  { label: 'LinkedIn', value: 'LINKEDIN' },
                  { label: 'Naukri', value: 'NAUKRI' },
                  { label: 'Careers Page', value: 'CAREERS_PAGE' },
                  { label: 'WhatsApp', value: 'WHATSAPP' },
                  { label: 'Referral', value: 'REFERRAL' },
                  { label: 'Other / Link', value: 'OTHER' },
                ]}
              />
            </div>
          </Card>

          <Card padded={false}>
            <DataTable
              columns={candCols}
              rows={candidates}
              rowKey={(c) => String(c.id)}
              onRowClick={(c) => setSelectedCandId(c.id)}
              loading={loading}
              pagination={{ page: candPage, limit: 15, total: candTotal, onPageChange: setCandPage }}
              emptyState={<EmptyState icon={<Users size={20} />} title="No candidate applications in your scope yet" />}
            />
          </Card>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setModalOpen(false)} />
          <form onSubmit={saveRequisition} className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{editing ? `Edit Draft ${editing.job_code}` : 'New Hiring Requisition'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-muted"><X size={18} /></button>
            </div>
            <FormInput label="Role / Job Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Senior Full Stack Engineer" />
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Department" value={deptId} onChange={(e) => setDeptId(e.target.value)} placeholder="Use my department" options={departments.map((d) => ({ label: d.name, value: String(d.id) }))} />
              <FormSelect label="Designation" value={desgId} onChange={(e) => setDesgId(e.target.value)} placeholder="Optional" options={designations.map((g) => ({ label: g.title, value: String(g.id) }))} />
              <FormInput label="Openings" type="number" min={1} max={100} value={openings} onChange={(e) => setOpenings(e.target.value)} />
              <FormSelect
                label="Employment Type"
                value={empType}
                onChange={(e) => setEmpType(e.target.value)}
                options={[
                  { label: 'Full Time', value: 'FULL_TIME' },
                  { label: 'Part Time', value: 'PART_TIME' },
                  { label: 'Contract', value: 'CONTRACT' },
                  { label: 'Intern', value: 'INTERN' },
                ]}
              />
              <FormInput label="Location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Bengaluru / Remote" />
              <FormInput label="Application Deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              <div className="col-span-2 grid grid-cols-2 gap-2">
                <FormInput label="Min Exp" type="number" step="0.5" min={0} value={expMin} onChange={(e) => setExpMin(e.target.value)} />
                <FormInput label="Max Exp" type="number" step="0.5" min={0} value={expMax} onChange={(e) => setExpMax(e.target.value)} />
              </div>
            </div>
            <FormInput label="Required Skills" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="React, Node.js, SQL" />
            <div>
              <label className="block text-xs font-medium text-primary dark:text-gray-200 mb-1">Role Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Responsibilities, required skills, and team context..."
                className="w-full rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busyId === -1}>{editing ? 'Save Draft' : 'Create Draft'}</Button>
            </div>
          </form>
        </div>
      )}

      {shareJob && shareJob.apply_token && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShareJob(null)} />
          <div className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Share Application Link</h3>
                <p className="text-xs text-muted">{shareJob.job_code} — {shareJob.title}</p>
              </div>
              <button type="button" onClick={() => setShareJob(null)} className="text-muted"><X size={18} /></button>
            </div>
            <div className="space-y-2">
              {SHARE_CHANNELS.map((ch) => {
                const url = `${window.location.origin}/apply/${shareJob.apply_token}${ch.key === 'OTHER' ? '' : `?source=${ch.key}`}`;
                return (
                  <div key={ch.key} className="rounded-lg border border-border dark:border-gray-800 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold">{ch.label}</p>
                      <p className="font-mono text-[11px] text-muted truncate">{url}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={shareCopiedKey === ch.key ? 'secondary' : 'outline'}
                      onClick={async () => {
                        await navigator.clipboard.writeText(url);
                        setShareCopiedKey(ch.key);
                        setTimeout(() => setShareCopiedKey(null), 1500);
                      }}
                      leftIcon={shareCopiedKey === ch.key ? <Check size={12} /> : <Copy size={12} />}
                    >
                      {shareCopiedKey === ch.key ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={() => setShareJob(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(detailJob)}
        onClose={() => setDetailJob(null)}
        title={detailJob ? `${detailJob.title} (${detailJob.job_code})` : 'Job Requisition'}
        subtitle={detailJob ? `${detailJob.department_name ?? 'My Dept'} · ${detailJob.work_location ?? 'Remote'}` : ''}
      >
        {detailJob && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge tone={jobTone[detailJob.status]}>{detailJob.status}</StatusBadge>
              <span className="font-mono">{detailJob.applications_count ?? 0} / {detailJob.max_applications ?? 200} applied</span>
            </div>
            {detailJob.status === 'OPEN' && detailJob.apply_token && (
              <div className="rounded-xl border border-brand-200 dark:border-brand-800 bg-brand-50/40 dark:bg-brand-950/20 p-3.5 space-y-2.5">
                <p className="font-semibold inline-flex items-center gap-1.5 text-brand-700 dark:text-brand-200">
                  <Link2 size={14} /> Application Portal Link
                </p>
                <p className="font-mono text-[11px] break-all bg-white/80 dark:bg-gray-900 rounded border border-border dark:border-gray-800 px-2.5 py-2">
                  {window.location.origin}/apply/{detailJob.apply_token}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => handleCopyApplyLink(detailJob)} leftIcon={<Copy size={12} />}>
                    {copiedJobId === detailJob.id ? 'Copied!' : 'Copy Application Link'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleShareOpen(detailJob)} leftIcon={<Share2 size={12} />}>
                    Share Channels
                  </Button>
                  <a
                    href={`/apply/${detailJob.apply_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border dark:border-gray-700 font-medium"
                  >
                    Open <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            )}
            {detailJob.skills && (
              <div>
                <h4 className="font-semibold uppercase tracking-wide text-muted mb-1">Required Skills</h4>
                <p>{detailJob.skills}</p>
              </div>
            )}
            {detailJob.description && (
              <div>
                <h4 className="font-semibold uppercase tracking-wide text-muted mb-1">Description</h4>
                <p className="text-muted whitespace-pre-wrap">{detailJob.description}</p>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

      <CandidateDrawer
        candidateId={selectedCandId}
        canWrite
        isManager
        onClose={() => setSelectedCandId(null)}
        onAction={(kind, detail) => setModal({ kind, detail })}
        onUpdated={load}
      />

      <RecruitmentActionModals
        kind={modal.kind}
        candidateId={modal.detail?.candidate.id ?? null}
        candidateName={modal.detail?.candidate.full_name}
        candidateEmail={modal.detail?.candidate.email}
        latestTestId={modal.detail?.tests[modal.detail.tests.length - 1]?.id ?? null}
        latestInterviewId={modal.detail?.interviews[modal.detail.interviews.length - 1]?.id ?? null}
        jobs={jobs}
        employees={employees}
        departments={departments}
        designations={designations}
        onClose={() => setModal({ kind: null })}
        onSuccess={(n) => {
          if (n) setMsg(n);
          load();
          if (selectedCandId) {
            const id = selectedCandId;
            setSelectedCandId(null);
            setTimeout(() => setSelectedCandId(id), 10);
          }
        }}
      />
    </div>
  );
}
