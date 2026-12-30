import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Globe,
  Link2,
  Pause,
  Play,
  Plus,
  Send,
  Share2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, SlideOverDrawer, StatusBadge, type Column } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiError } from '@/lib/api';
import { hrRecruitmentApi } from '@/lib/hrApi';
import type { DepartmentRow, DesignationRow, JobRequisitionRow } from '@/types/hr';
import { formatDate, formatINR } from '@/utils/format';

interface JobsTabProps {
  canWrite: boolean;
  canPublish?: boolean;
  createTrigger?: number;
  departments: DepartmentRow[];
  designations: DesignationRow[];
  onError: (msg: string | null) => void;
}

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

export function JobsTab({ canWrite, canPublish = canWrite, createTrigger = 0, departments, designations, onError }: JobsTabProps) {
  const [jobs, setJobs] = useState<JobRequisitionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [copiedJobId, setCopiedJobId] = useState<number | null>(null);
  const [shareJob, setShareJob] = useState<JobRequisitionRow | null>(null);
  const [shareCopiedKey, setShareCopiedKey] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobRequisitionRow | null>(null);
  const [title, setTitle] = useState('');
  const [deptId, setDeptId] = useState('');
  const [desgId, setDesgId] = useState('');
  const [openings, setOpenings] = useState('1');
  const [maxApps, setMaxApps] = useState('200');
  const [deadline, setDeadline] = useState('');
  const [location, setLocation] = useState('');
  const [empType, setEmpType] = useState('FULL_TIME');
  const [budgetMax, setBudgetMax] = useState('');
  const [skills, setSkills] = useState('');
  const [description, setDescription] = useState('');
  const [expMin, setExpMin] = useState('');
  const [expMax, setExpMax] = useState('');

  const [careersCfg, setCareersCfg] = useState<{
    company_name: string;
    company_slug: string;
    careers_enabled: boolean;
    careers_tagline: string | null;
    careers_intro: string | null;
    careers_show_openings_count: boolean;
  } | null>(null);
  const [careersSaving, setCareersSaving] = useState(false);
  const [copiedCareersUrl, setCopiedCareersUrl] = useState(false);

  const [detailJob, setDetailJob] = useState<{
    job: JobRequisitionRow & { designation_title?: string | null; description?: string | null; skills?: string | null; budget_max?: number | null };
    partners: Array<{ partner_id: number; company_name: string; commission_type: string; commission_value: number; revoked_at: string | null }>;
    pipeline: Array<{ stage: string; count: number }>;
    candidates?: Array<{ id: number; application_ref?: string | null; full_name: string; email: string; phone?: string | null; source?: string; stage: string; screening_score?: number | null; created_at: string }>;
  } | null>(null);

  const [capMaxInput, setCapMaxInput] = useState('200');
  const [capDeadlineInput, setCapDeadlineInput] = useState('');
  const [capAccepting, setCapAccepting] = useState(true);
  const [capSaving, setCapSaving] = useState(false);

  const [partnerJob, setPartnerJob] = useState<JobRequisitionRow | null>(null);
  const [assignedPartners, setAssignedPartners] = useState<Array<{ partner_id: number; company_name: string; commission_type: string; commission_value: number; revoked_at: string | null }>>([]);
  const [allPartners, setAllPartners] = useState<Array<{ id: number; company_name: string; commission_type: string; commission_value: number }>>([]);
  const [partnerId, setPartnerId] = useState('');
  const [commType, setCommType] = useState('PERCENT_OF_CTC');
  const [commVal, setCommVal] = useState('8.33');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, cs] = await Promise.all([
        hrRecruitmentApi.jobs({
          page,
          limit: 15,
          status: statusFilter || undefined,
          q: debouncedSearch || undefined,
        }),
        hrRecruitmentApi.careersSettings().catch(() => null),
      ]);
      setJobs(res.data);
      setTotal(res.meta.total);
      if (cs) setCareersCfg(cs);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to load job requisitions.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch, onError]);

  const openDetailDrawer = async (j: JobRequisitionRow) => {
    const det = await hrRecruitmentApi.jobDetail(j.id);
    setDetailJob(det);
    setCapMaxInput(String(det.job.max_applications ?? 200));
    setCapDeadlineInput(det.job.application_deadline ? String(det.job.application_deadline).slice(0, 10) : '');
    setCapAccepting(Boolean(det.job.accepting_applications ?? 1));
  };

  const getOrCreateLinkUrl = async (j: JobRequisitionRow, src?: string) => {
    let token = j.apply_token;
    if (!token) {
      const generated = await hrRecruitmentApi.generateApplicationLink(j.id);
      token = generated.apply_token;
      await load();
    }
    const base = `${window.location.origin}/apply/${token}`;
    return src && src !== 'OTHER' ? `${base}?source=${src}` : base;
  };

  const handleCopyApplyLink = async (j: JobRequisitionRow) => {
    onError(null);
    try {
      const url = await getOrCreateLinkUrl(j);
      await navigator.clipboard.writeText(url);
      setCopiedJobId(j.id);
      setTimeout(() => setCopiedJobId(null), 2000);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to copy application link.');
    }
  };

  const handleShareOpen = async (j: JobRequisitionRow) => {
    onError(null);
    try {
      if (!j.apply_token) {
        const res = await hrRecruitmentApi.generateApplicationLink(j.id);
        setShareJob({ ...j, apply_token: res.apply_token });
        await load();
      } else {
        setShareJob(j);
      }
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to prepare share link.');
    }
  };

  const saveCapSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailJob) return;
    setCapSaving(true);
    onError(null);
    try {
      await hrRecruitmentApi.updateApplicationSettings(detailJob.job.id, {
        max_applications: Number(capMaxInput) || 200,
        application_deadline: capDeadlineInput || null,
        accepting_applications: capAccepting,
      });
      await openDetailDrawer(detailJob.job);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to update application settings.');
    } finally {
      setCapSaving(false);
    }
  };

  const togglePublishJob = async (j: JobRequisitionRow) => {
    setBusyId(j.id);
    onError(null);
    try {
      await hrRecruitmentApi.publishJob(j.id, !j.is_published);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to change public visibility.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleCareersPage = async (enabled: boolean) => {
    if (!careersCfg) return;
    setCareersSaving(true);
    onError(null);
    try {
      const updated = await hrRecruitmentApi.updateCareersSettings({
        careers_enabled: enabled,
        careers_tagline: careersCfg.careers_tagline,
        careers_intro: careersCfg.careers_intro,
        careers_show_openings_count: careersCfg.careers_show_openings_count,
      });
      setCareersCfg((prev) => (prev ? { ...prev, ...(updated as Partial<typeof prev>) } : prev));
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to update Careers Page setting.');
    } finally {
      setCareersSaving(false);
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  const openCreateModal = useCallback(() => {
    setEditingJob(null);
    setTitle('');
    setDeptId('');
    setDesgId('');
    setOpenings('1');
    setMaxApps('200');
    setDeadline('');
    setLocation('');
    setEmpType('FULL_TIME');
    setBudgetMax('');
    setSkills('');
    setDescription('');
    setExpMin('');
    setExpMax('');
    setCreateOpen(true);
  }, []);

  useEffect(() => {
    if (createTrigger > 0 && canWrite) {
      openCreateModal();
    }
  }, [createTrigger, canWrite, openCreateModal]);

  const openEditModal = async (job: JobRequisitionRow) => {
    const detail = await hrRecruitmentApi.jobDetail(job.id);
    const j = detail.job as JobRequisitionRow & {
      department_id?: number;
      designation_id?: number;
      employment_type?: string;
      budget_max?: number;
      skills?: string;
      description?: string;
      experience_min_years?: number;
      experience_max_years?: number;
    };
    setEditingJob(job);
    setTitle(j.title);
    setDeptId(j.department_id ? String(j.department_id) : '');
    setDesgId(j.designation_id ? String(j.designation_id) : '');
    setOpenings(String(j.openings));
    setMaxApps(String(j.max_applications ?? 200));
    setDeadline(j.application_deadline ? String(j.application_deadline).slice(0, 10) : '');
    setLocation(j.work_location ?? '');
    setEmpType(j.employment_type ?? 'FULL_TIME');
    setBudgetMax(j.budget_max ? String(j.budget_max) : '');
    setSkills(j.skills ?? '');
    setDescription(j.description ?? '');
    setExpMin(j.experience_min_years != null ? String(j.experience_min_years) : '');
    setExpMax(j.experience_max_years != null ? String(j.experience_max_years) : '');
    setCreateOpen(true);
  };

  const saveJob = async (e: FormEvent) => {
    e.preventDefault();
    setBusyId(-1);
    onError(null);
    const body = {
      title: title.trim(),
      department_id: deptId ? Number(deptId) : undefined,
      designation_id: desgId ? Number(desgId) : undefined,
      openings: Number(openings) || 1,
      max_applications: Number(maxApps) || 200,
      application_deadline: deadline || undefined,
      work_location: location.trim() || undefined,
      employment_type: empType,
      budget_max: budgetMax ? Number(budgetMax) : undefined,
      skills: skills.trim() || undefined,
      description: description.trim() || undefined,
      experience_min_years: expMin ? Number(expMin) : undefined,
      experience_max_years: expMax ? Number(expMax) : undefined,
    };
    try {
      if (editingJob) {
        await hrRecruitmentApi.updateJob(editingJob.id, body);
      } else {
        await hrRecruitmentApi.createJob(body);
      }
      setCreateOpen(false);
      setEditingJob(null);
      setTitle('');
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to save job.');
    } finally {
      setBusyId(null);
    }
  };

  const runJobAction = async (id: number, action: 'submit' | 'hold' | 'resume' | 'close') => {
    setBusyId(id);
    onError(null);
    try {
      if (action === 'submit') await hrRecruitmentApi.submitJob(id);
      if (action === 'hold') await hrRecruitmentApi.holdJob(id);
      if (action === 'resume') await hrRecruitmentApi.resumeJob(id);
      if (action === 'close') await hrRecruitmentApi.closeJob(id);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Job transition failed.');
    } finally {
      setBusyId(null);
    }
  };

  const openPartnerModal = async (job: JobRequisitionRow) => {
    setPartnerJob(job);
    const [detail, partners] = await Promise.all([
      hrRecruitmentApi.jobDetail(job.id),
      hrRecruitmentApi.hiringPartners().catch(() => ({ data: [] })),
    ]);
    setAssignedPartners(detail.partners);
    setAllPartners(partners.data);
    if (partners.data[0]) setPartnerId(String(partners.data[0].id));
  };

  const assignPartner = async (e: FormEvent) => {
    e.preventDefault();
    if (!partnerJob || !partnerId) return;
    setBusyId(partnerJob.id);
    try {
      await hrRecruitmentApi.assignPartner(partnerJob.id, {
        partner_id: Number(partnerId),
        commission_type: commType,
        commission_value: Number(commVal || 0),
      });
      await openPartnerModal(partnerJob);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to assign partner.');
    } finally {
      setBusyId(null);
    }
  };

  const revokePartner = async (pid: number) => {
    if (!partnerJob) return;
    await hrRecruitmentApi.revokePartner(partnerJob.id, pid);
    await openPartnerModal(partnerJob);
  };

  const cols: Column<JobRequisitionRow>[] = [
    {
      key: 'title',
      header: 'Requisition',
      render: (j) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{j.title}</p>
          <p className="text-xs font-mono text-muted">{j.job_code} · {j.department_name ?? 'General'} · {j.work_location ?? 'Remote'}</p>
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
      render: (j) => {
        const count = j.applications_count ?? j.candidate_count ?? 0;
        const cap = j.max_applications ?? 200;
        const full = count >= cap;
        return (
          <StatusBadge tone={full ? 'error' : 'neutral'}>
            <span className="font-mono">{count}/{cap}</span>
          </StatusBadge>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (j) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge tone={jobTone[j.status]}>{j.status.replace(/_/g, ' ')}</StatusBadge>
          {Boolean(j.is_published) && j.status === 'OPEN' && <StatusBadge tone="brand">Careers</StatusBadge>}
        </div>
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (j) => <span className="font-mono text-xs text-muted">{formatDate(j.created_at)}</span>,
    },
    ...(canWrite || canPublish
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right' as const,
            render: (j: JobRequisitionRow) => (
              <div className="flex flex-wrap justify-end gap-1.5" onClick={(ev) => ev.stopPropagation()}>
                {canWrite && ['DRAFT', 'ON_HOLD', 'OPEN'].includes(j.status) && (
                  <Button size="sm" variant="ghost" onClick={() => openEditModal(j)} title="Edit Requisition">
                    <Edit2 size={13} />
                  </Button>
                )}
                {canWrite && j.status === 'DRAFT' && (
                  <Button size="sm" variant="secondary" isLoading={busyId === j.id} onClick={() => runJobAction(j.id, 'submit')} leftIcon={<Send size={12} />}>
                    Submit
                  </Button>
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
                    <Button size="sm" variant="ghost" onClick={() => handleShareOpen(j)} title="Share Application Link">
                      <Share2 size={13} />
                    </Button>
                    {canPublish && (
                      <Button
                        size="sm"
                        variant={j.is_published ? 'secondary' : 'outline'}
                        isLoading={busyId === j.id}
                        onClick={() => togglePublishJob(j)}
                        leftIcon={<Globe size={12} />}
                      >
                        {j.is_published ? 'Unpublish' : 'Publish'}
                      </Button>
                    )}
                    {canWrite && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => openPartnerModal(j)} leftIcon={<Users size={12} />}>Partners</Button>
                        <Button size="sm" variant="ghost" isLoading={busyId === j.id} onClick={() => runJobAction(j.id, 'hold')} title="Hold"><Pause size={13} /></Button>
                        <Button size="sm" variant="ghost" isLoading={busyId === j.id} onClick={() => runJobAction(j.id, 'close')} title="Close"><XCircle size={13} className="text-error" /></Button>
                      </>
                    )}
                  </>
                )}
                {canWrite && j.status === 'ON_HOLD' && (
                  <>
                    <Button size="sm" variant="outline" isLoading={busyId === j.id} onClick={() => runJobAction(j.id, 'resume')} leftIcon={<Play size={12} />}>Resume</Button>
                    <Button size="sm" variant="ghost" isLoading={busyId === j.id} onClick={() => runJobAction(j.id, 'close')} title="Close"><XCircle size={13} className="text-error" /></Button>
                  </>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      {careersCfg && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200 flex items-center justify-center shrink-0">
                <Globe size={17} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">Optional Public Careers Page</p>
                  <StatusBadge tone={careersCfg.careers_enabled ? 'success' : 'neutral'}>
                    {careersCfg.careers_enabled ? 'ACTIVE' : 'INACTIVE (Default)'}
                  </StatusBadge>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  {careersCfg.careers_enabled
                    ? 'Published OPEN jobs appear on your company Careers Page and route applicants into your centralized application portal.'
                    : 'Disabled by default. Individual job application links (/apply/...) work independently even while Careers Page is off.'}
                </p>
                {careersCfg.careers_enabled && (
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                    <span className="font-mono text-brand-600 dark:text-brand-300">
                      {window.location.origin}/careers/{careersCfg.company_slug}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${window.location.origin}/careers/${careersCfg.company_slug}`);
                        setCopiedCareersUrl(true);
                        setTimeout(() => setCopiedCareersUrl(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-muted hover:text-primary"
                    >
                      <Copy size={11} /> {copiedCareersUrl ? 'Copied!' : 'Copy URL'}
                    </button>
                    <a
                      href={`/careers/${careersCfg.company_slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-300 hover:underline"
                    >
                      Preview <ExternalLink size={11} />
                    </a>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={careersCfg.careers_enabled ? 'outline' : 'secondary'}
                isLoading={careersSaving}
                onClick={() => toggleCareersPage(!careersCfg.careers_enabled)}
              >
                {careersCfg.careers_enabled ? 'Disable Public Careers' : 'Enable Public Careers'}
              </Button>
            </div>
          </div>
        </Card>
      )}
      <Card
        padded={false}
        title="Job Requisitions"
        subtitle={`${total} requisitions`}
        action={
          <div className="flex items-center gap-2">
            <div className="w-36">
              <FormSelect
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                options={[
                  { label: 'All statuses', value: '' },
                  { label: 'OPEN', value: 'OPEN' },
                  { label: 'DRAFT', value: 'DRAFT' },
                  { label: 'PENDING_APPROVAL', value: 'PENDING_APPROVAL' },
                  { label: 'ON_HOLD', value: 'ON_HOLD' },
                  { label: 'FILLED', value: 'FILLED' },
                  { label: 'CLOSED', value: 'CLOSED' },
                ]}
              />
            </div>
            {canWrite && <Button size="sm" leftIcon={<Plus size={14} />} onClick={openCreateModal}>Create Job</Button>}
          </div>
        }
      >
        <DataTable
          columns={cols}
          rows={jobs}
          rowKey={(j) => String(j.id)}
          onRowClick={openDetailDrawer}
          searchQuery={search}
          onSearchChange={(q) => {
            setPage(1);
            setSearch(q);
          }}
          searchPlaceholder="Search job title or code…"
          loading={loading}
          pagination={{ page, limit: 15, total, onPageChange: setPage }}
          emptyState={<EmptyState icon={<Briefcase size={20} />} title="No job requisitions yet" />}
        />
      </Card>

      {createOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCreateOpen(false)} />
          <form onSubmit={saveJob} className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{editingJob ? `Edit ${editingJob.job_code}` : 'Create Draft Job Requisition'}</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-muted"><X size={18} /></button>
            </div>
            <FormInput label="Job Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Senior Backend Engineer" />
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Department" placeholder="Any" value={deptId} onChange={(e) => setDeptId(e.target.value)} options={departments.map((d) => ({ label: d.name, value: String(d.id) }))} />
              <FormSelect label="Designation" placeholder="Any" value={desgId} onChange={(e) => setDesgId(e.target.value)} options={designations.map((g) => ({ label: g.title, value: String(g.id) }))} />
              <FormInput label="Openings" type="number" min={1} max={500} value={openings} onChange={(e) => setOpenings(e.target.value)} />
              <FormInput label="Max Applications Limit" type="number" min={1} max={100000} value={maxApps} onChange={(e) => setMaxApps(e.target.value)} />
              <FormSelect label="Employment Type" value={empType} onChange={(e) => setEmpType(e.target.value)} options={[
                { label: 'Full Time', value: 'FULL_TIME' },
                { label: 'Part Time', value: 'PART_TIME' },
                { label: 'Contract', value: 'CONTRACT' },
                { label: 'Intern', value: 'INTERN' },
              ]} />
              <FormInput label="Application Deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              <FormInput label="Location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Bengaluru / Hybrid" />
              <FormInput label="Max Budget (CTC)" type="number" min={0} value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} />
              <FormInput label="Min Experience (yrs)" type="number" step="0.5" min={0} value={expMin} onChange={(e) => setExpMin(e.target.value)} />
              <FormInput label="Max Experience (yrs)" type="number" step="0.5" min={0} value={expMax} onChange={(e) => setExpMax(e.target.value)} />
            </div>
            <FormInput label="Required Skills (comma-separated)" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Node.js, TypeScript, MySQL, React" />
            <div>
              <label className="block text-xs font-medium text-primary dark:text-gray-200 mb-1">Job Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Role responsibilities, expectations, and qualifications..."
                className="w-full rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 px-3 py-2 text-xs text-primary dark:text-gray-100"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busyId === -1}>{editingJob ? 'Save Changes' : 'Save Draft'}</Button>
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
            <p className="text-xs text-muted">
              Copy a source-tagged link below to track exactly which channel applicants come from in your ATS pipeline.
            </p>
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
            <div className="flex items-center justify-between pt-2 border-t border-border dark:border-gray-800">
              <a
                href={`/apply/${shareJob.apply_token}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-300 hover:underline"
              >
                <ExternalLink size={13} /> Open Candidate Application Portal
              </a>
              <Button size="sm" variant="outline" onClick={() => setShareJob(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(detailJob)}
        onClose={() => setDetailJob(null)}
        title={detailJob ? `${detailJob.job.title} (${detailJob.job.job_code})` : 'Job Requisition'}
        subtitle={detailJob ? `${detailJob.job.department_name ?? 'General'} · ${detailJob.job.work_location ?? 'Remote'}` : ''}
      >
        {detailJob && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge tone={jobTone[detailJob.job.status]}>{detailJob.job.status}</StatusBadge>
              {detailJob.job.budget_max && (
                <span className="font-mono font-semibold">Budget Max: {formatINR(detailJob.job.budget_max)}</span>
              )}
            </div>

            {/* Centralized Application Link & Quota */}
            {detailJob.job.status === 'OPEN' && detailJob.job.apply_token && (
              <div className="rounded-xl border border-brand-200 dark:border-brand-800 bg-brand-50/40 dark:bg-brand-950/20 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold inline-flex items-center gap-1.5 text-brand-700 dark:text-brand-200">
                    <Link2 size={14} /> Candidate Application Portal Link
                  </span>
                  <span className="font-mono font-semibold">
                    {detailJob.job.applications_count ?? 0} / {detailJob.job.max_applications ?? 200} applied
                  </span>
                </div>
                <p className="font-mono text-[11px] break-all bg-white/80 dark:bg-gray-900 rounded-lg border border-border dark:border-gray-800 px-2.5 py-2">
                  {window.location.origin}/apply/{detailJob.job.apply_token}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleCopyApplyLink(detailJob.job)}
                    leftIcon={copiedJobId === detailJob.job.id ? <Check size={12} /> : <Copy size={12} />}
                  >
                    {copiedJobId === detailJob.job.id ? 'Copied!' : 'Copy Application Link'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleShareOpen(detailJob.job)} leftIcon={<Share2 size={12} />}>
                    Share Channels
                  </Button>
                  <a
                    href={`/apply/${detailJob.job.apply_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 font-medium"
                  >
                    Open Portal <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            )}

            {/* Application Cap & Reopen Controls (HR / Company Admin) */}
            {(canWrite || canPublish) && (
              <form onSubmit={saveCapSettings} className="rounded-xl border border-border dark:border-gray-800 p-3.5 space-y-3">
                <p className="font-semibold uppercase tracking-wide text-muted">Application Intake Settings</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <FormInput
                    label="Max Applications"
                    type="number"
                    min={1}
                    max={100000}
                    value={capMaxInput}
                    onChange={(e) => setCapMaxInput(e.target.value)}
                  />
                  <FormInput
                    label="Application Deadline"
                    type="date"
                    value={capDeadlineInput}
                    onChange={(e) => setCapDeadlineInput(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={capAccepting} onChange={(e) => setCapAccepting(e.target.checked)} />
                  <span>Accepting new applications (uncheck to pause intake)</span>
                </label>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" variant="secondary" isLoading={capSaving}>
                    Update Intake Settings
                  </Button>
                </div>
              </form>
            )}

            {detailJob.job.skills && (
              <div>
                <h4 className="font-semibold uppercase tracking-wide text-muted mb-1">Required Skills</h4>
                <p className="text-primary dark:text-gray-200">{detailJob.job.skills}</p>
              </div>
            )}
            {detailJob.job.description && (
              <div>
                <h4 className="font-semibold uppercase tracking-wide text-muted mb-1">Job Description</h4>
                <p className="text-muted whitespace-pre-wrap">{detailJob.job.description}</p>
              </div>
            )}
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-muted mb-2">Pipeline Breakdown</h4>
              {detailJob.pipeline.length === 0 ? (
                <p className="text-muted">No candidates in pipeline yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {detailJob.pipeline.map((p) => (
                    <div key={p.stage} className="rounded-lg border border-border dark:border-gray-800 px-3 py-2 flex justify-between">
                      <span>{p.stage.replace(/_/g, ' ')}</span>
                      <span className="font-mono font-semibold">{p.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-muted mb-2">Applications ({detailJob.candidates?.length ?? 0})</h4>
              {!detailJob.candidates?.length ? (
                <p className="text-muted">No applications recorded for this job yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {detailJob.candidates.map((cand) => (
                    <div key={cand.id} className="rounded-lg border border-border dark:border-gray-800 px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-primary dark:text-gray-100">{cand.full_name}</p>
                        <p className="font-mono text-muted text-[11px]">{cand.application_ref ?? cand.email} · {cand.source ?? 'DIRECT'}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {cand.screening_score != null && (
                          <span className="font-mono text-[11px] text-brand-600 dark:text-brand-200">{cand.screening_score}%</span>
                        )}
                        <StatusBadge tone="brand">{cand.stage.replace(/_/g, ' ')}</StatusBadge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-muted mb-2">Assigned Hiring Partners</h4>
              {detailJob.partners.length === 0 ? (
                <p className="text-muted">No hiring partners assigned.</p>
              ) : (
                <div className="space-y-1.5">
                  {detailJob.partners.map((p) => (
                    <div key={p.partner_id} className="rounded-lg border border-border dark:border-gray-800 px-3 py-2 flex justify-between">
                      <span className="font-medium">{p.company_name}</span>
                      <span className="font-mono text-muted">
                        {p.commission_type} ({p.commission_value}) {p.revoked_at ? '· REVOKED' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {partnerJob && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPartnerJob(null)} />
          <div className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Assign Hiring Partners — {partnerJob.job_code}</h3>
              <button type="button" onClick={() => setPartnerJob(null)} className="text-muted"><X size={18} /></button>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {assignedPartners.filter((p) => !p.revoked_at).map((p) => (
                <div key={p.partner_id} className="flex items-center justify-between text-xs border border-border dark:border-gray-800 rounded-lg px-3 py-2">
                  <span><strong>{p.company_name}</strong> · {p.commission_type} ({p.commission_value})</span>
                  <Button size="sm" variant="ghost" onClick={() => revokePartner(p.partner_id)}>Revoke</Button>
                </div>
              ))}
            </div>
            <form onSubmit={assignPartner} className="space-y-3 pt-2 border-t border-border dark:border-gray-800">
              <FormSelect label="Hiring Partner" required value={partnerId} onChange={(e) => setPartnerId(e.target.value)} options={allPartners.map((p) => ({ label: p.company_name, value: String(p.id) }))} placeholder="Select hiring partner" />
              <div className="grid grid-cols-2 gap-3">
                <FormSelect label="Commission Type" value={commType} onChange={(e) => setCommType(e.target.value)} options={[
                  { label: '% of CTC', value: 'PERCENT_OF_CTC' },
                  { label: 'Fixed Amount', value: 'FIXED' },
                ]} />
                <FormInput label="Commission Value" type="number" step="0.01" min={0} value={commVal} onChange={(e) => setCommVal(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPartnerJob(null)}>Close</Button>
                <Button type="submit" variant="secondary" disabled={!partnerId} isLoading={busyId === partnerJob.id}>Assign Partner</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
