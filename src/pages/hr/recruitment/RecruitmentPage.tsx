import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Briefcase, Calendar, Columns3, List, Plus, Users } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, StatusBadge, type Column } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiError } from '@/lib/api';
import { hrEmployeesApi, hrRecruitmentApi, orgApi } from '@/lib/hrApi';
import type { CandidateRow } from '@/types';
import type { CandidateDetailResponse, DepartmentRow, DesignationRow, EmployeeRow, JobRequisitionRow } from '@/types/hr';
import { formatDate, getInitials } from '@/utils/format';
import { EmployeeInterviewsPage } from '@/pages/employee/EmployeeInterviewsPage';
import { CandidateDrawer } from './CandidateDrawer';
import { JobsTab } from './JobsTab';
import { RecruitmentActionModals, type RecActionKind } from './RecruitmentActionModals';

const KANBAN_COLUMNS: Array<{ key: string; label: string; stages: string[]; tone: 'brand' | 'info' | 'warning' | 'success' | 'error' }> = [
  { key: 'APPLIED', label: 'APPLIED', stages: ['APPLIED'], tone: 'brand' },
  { key: 'SCREENING', label: 'SCREENING', stages: ['SCREENING', 'TEST_LINK_SENT', 'TEST_LOGGED'], tone: 'info' },
  { key: 'INTERVIEW', label: 'INTERVIEW', stages: ['INTERVIEW', 'INTERVIEW_SCHEDULED', 'FEEDBACK_RECEIVED'], tone: 'warning' },
  { key: 'OFFER', label: 'OFFER', stages: ['OFFER', 'OFFERED'], tone: 'success' },
  { key: 'REJECTED', label: 'REJECTED', stages: ['REJECTED', 'WITHDRAWN'], tone: 'error' },
  { key: 'HIRED', label: 'HIRED', stages: ['HIRED'], tone: 'success' },
];

export function RecruitmentPage() {
  const { role, user } = useAuth();
  const canWrite = role === 'HR';
  const canPublish = role === 'HR' || role === 'COMPANY_ADMIN';
  const hasEmployeePanel = Boolean(user?.employee_id);

  const [tab, setTab] = useState<'pipeline' | 'jobs' | 'panel'>('pipeline');
  const [createJobSeq, setCreateJobSeq] = useState(0);
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [stageLane, setStageLane] = useState('All');
  const [jobFilter, setJobFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [minExpFilter, setMinExpFilter] = useState('');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const debouncedSkill = useDebounce(skillFilter, 300);

  const [jobs, setJobs] = useState<JobRequisitionRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [designations, setDesignations] = useState<DesignationRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedCandId, setSelectedCandId] = useState<number | null>(null);
  const [modal, setModal] = useState<{ kind: RecActionKind; detail?: CandidateDetailResponse }>({ kind: null });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const laneDef = KANBAN_COLUMNS.find((c) => c.key === stageLane);
      const [candRes, jobRes, empRes, depts, desgs] = await Promise.all([
        hrRecruitmentApi.candidates({
          page: viewMode === 'kanban' ? 1 : page,
          limit: viewMode === 'kanban' ? 100 : 15,
          job_id: jobFilter ? Number(jobFilter) : undefined,
          department_id: deptFilter ? Number(deptFilter) : undefined,
          source: sourceFilter || undefined,
          stages: laneDef ? laneDef.stages.join(',') : undefined,
          skill: debouncedSkill || undefined,
          min_exp: minExpFilter ? Number(minExpFilter) : undefined,
          q: debouncedQuery || undefined,
        }),
        hrRecruitmentApi.jobs({ page: 1, limit: 100 }),
        hrEmployeesApi.list({ page: 1, limit: 100, status: 'ACTIVE' }),
        orgApi.departments(),
        orgApi.designations(),
      ]);
      setCandidates(candRes.data);
      setTotal(candRes.meta.total);
      setJobs(jobRes.data);
      setEmployees(empRes.data);
      setDepartments(depts);
      setDesignations(desgs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load recruitment pipeline.');
    } finally {
      setLoading(false);
    }
  }, [page, viewMode, stageLane, jobFilter, deptFilter, sourceFilter, debouncedSkill, minExpFilter, debouncedQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const cols: Column<CandidateRow>[] = [
    {
      key: 'full_name',
      header: 'Candidate',
      sortable: true,
      render: (c) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-brand-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {getInitials(c.full_name)}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary dark:text-gray-100 truncate">{c.full_name}</p>
            <p className="text-xs font-mono text-muted truncate">{c.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'job_title', header: 'Role' },
    {
      key: 'skills',
      header: 'Skills / Exp',
      render: (c) => (
        <div className="text-xs">
          <p className="font-mono">{c.total_experience_years != null ? `${c.total_experience_years}y` : '—'} {c.screening_score != null ? `· JD ${c.screening_score}%` : ''}</p>
          <p className="text-muted truncate max-w-[180px]">{c.skills ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (c) => (
        <StatusBadge tone={c.stage === 'HIRED' || c.stage === 'OFFER' || c.stage === 'OFFERED' ? 'success' : c.stage === 'REJECTED' ? 'error' : 'brand'} dot>
          {c.stage.replace(/_/g, ' ')}
        </StatusBadge>
      ),
    },
    { key: 'source', header: 'Source', render: (c) => <span className="text-xs text-muted">{c.partner ?? c.source}</span> },
    { key: 'created_at', header: 'Applied', render: (c) => <span className="font-mono text-xs text-muted">{formatDate(c.created_at)}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Recruitment & ATS</h1>
          <p className="text-sm text-muted mt-0.5">Kanban ATS pipeline, resume screening, `.ics` panel scorecards, offers, and atomic hire conversion.</p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<Briefcase size={16} />}
              onClick={() => {
                setTab('jobs');
                setCreateJobSeq((n) => n + 1);
              }}
            >
              Create Job
            </Button>
            <Button leftIcon={<Plus size={16} />} onClick={() => setModal({ kind: 'addCandidate' })}>
              Add Candidate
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
        <div className="rounded-xl border border-brand-200 bg-brand-50 dark:bg-brand-900/20 px-4 py-3 flex items-center justify-between gap-2 text-xs text-brand-800 dark:text-brand-200">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold">Dismiss</button>
        </div>
      )}

      <div className="flex items-center gap-2 border-b border-border dark:border-gray-800">
        <button
          type="button"
          onClick={() => setTab('pipeline')}
          className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === 'pipeline' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
          }`}
        >
          <Users size={15} /> Candidate Pipeline ({total})
        </button>
        <button
          type="button"
          onClick={() => setTab('jobs')}
          className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
            tab === 'jobs' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
          }`}
        >
          <Briefcase size={15} /> Job Requisitions ({jobs.length})
        </button>
        {hasEmployeePanel && (
          <button
            type="button"
            onClick={() => setTab('panel')}
            className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${
              tab === 'panel' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'
            }`}
          >
            <Calendar size={15} /> My Panel Interviews
          </button>
        )}
      </div>

      {tab === 'pipeline' ? (
        <div className="space-y-4">
          {/* Search, Filters & View Toggle */}
          <Card>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 flex-1">
                <FormInput
                  label="Search Candidate / Ref"
                  placeholder="Name, email, phone, ref..."
                  value={query}
                  onChange={(e) => { setPage(1); setQuery(e.target.value); }}
                />
                <FormSelect
                  label="Filter by Job"
                  value={jobFilter}
                  onChange={(e) => { setPage(1); setJobFilter(e.target.value); }}
                  options={[{ label: 'All Jobs', value: '' }, ...jobs.map((j) => ({ label: `${j.job_code} — ${j.title}`, value: String(j.id) }))]}
                />
                <FormSelect
                  label="Department"
                  value={deptFilter}
                  onChange={(e) => { setPage(1); setDeptFilter(e.target.value); }}
                  options={[{ label: 'All Departments', value: '' }, ...departments.map((d) => ({ label: d.name, value: String(d.id) }))]}
                />
                <FormSelect
                  label="Source"
                  value={sourceFilter}
                  onChange={(e) => { setPage(1); setSourceFilter(e.target.value); }}
                  options={[
                    { label: 'All Sources', value: '' },
                    { label: 'LinkedIn', value: 'LINKEDIN' },
                    { label: 'Naukri', value: 'NAUKRI' },
                    { label: 'Careers Page', value: 'CAREERS_PAGE' },
                    { label: 'WhatsApp', value: 'WHATSAPP' },
                    { label: 'Referral', value: 'REFERRAL' },
                    { label: 'Direct / Manual', value: 'DIRECT' },
                    { label: 'Partner', value: 'PARTNER' },
                    { label: 'Other / Link', value: 'OTHER' },
                  ]}
                />
                <FormInput
                  label="Filter by Skill"
                  placeholder="e.g. React, SQL"
                  value={skillFilter}
                  onChange={(e) => { setPage(1); setSkillFilter(e.target.value); }}
                />
                <FormInput
                  label="Min Experience (yrs)"
                  type="number"
                  step="0.5"
                  min={0}
                  value={minExpFilter}
                  onChange={(e) => { setPage(1); setMinExpFilter(e.target.value); }}
                />
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-border dark:border-gray-800 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('kanban')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 ${
                    viewMode === 'kanban' ? 'bg-brand-500 text-white' : 'text-muted hover:text-primary'
                  }`}
                >
                  <Columns3 size={13} /> Kanban
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 ${
                    viewMode === 'table' ? 'bg-brand-500 text-white' : 'text-muted hover:text-primary'
                  }`}
                >
                  <List size={13} /> Table
                </button>
              </div>
            </div>
          </Card>

          {viewMode === 'kanban' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
              {KANBAN_COLUMNS.map((col) => {
                const items = candidates.filter((c) => col.stages.includes(c.stage));
                return (
                  <div key={col.key} className="rounded-xl border border-border dark:border-gray-800 bg-surface/60 dark:bg-gray-900/60 flex flex-col min-h-[280px]">
                    <div className="px-3 py-2.5 border-b border-border dark:border-gray-800 flex items-center justify-between">
                      <span className="text-xs font-semibold tracking-wide text-primary dark:text-gray-100">{col.label}</span>
                      <StatusBadge tone={col.tone}>{items.length}</StatusBadge>
                    </div>
                    <div className="p-2.5 space-y-2.5 flex-1 overflow-y-auto max-h-[620px]">
                      {items.length === 0 ? (
                        <p className="text-[11px] text-muted text-center py-6">No candidates</p>
                      ) : (
                        items.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCandId(c.id)}
                            className="w-full text-left rounded-lg border border-border dark:border-gray-800 bg-card dark:bg-gray-950 p-3 space-y-1.5 hover:border-brand-400 transition-colors shadow-sm"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <p className="text-xs font-semibold text-primary dark:text-gray-100 truncate">{c.full_name}</p>
                              {c.screening_score != null && (
                                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200 shrink-0">
                                  {c.screening_score}%
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted truncate">{c.job_title}</p>
                            <div className="flex items-center justify-between text-[10px] font-mono text-muted">
                              <span>{c.total_experience_years != null ? `${c.total_experience_years}y exp` : 'Exp —'}</span>
                              <span>{formatDate(c.created_at)}</span>
                            </div>
                            {c.skills && (
                              <p className="text-[10px] text-muted truncate">{c.skills}</p>
                            )}
                            {c.stage !== col.key && (
                              <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-muted">
                                {c.stage.replace(/_/g, ' ')}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <Card padded={false}>
              <div className="flex items-center gap-1 px-4 pt-3 border-b border-border dark:border-gray-800 overflow-x-auto">
                {['All', ...KANBAN_COLUMNS.map((c) => c.key)].map((s) => {
                  const active = stageLane === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => { setPage(1); setStageLane(s); }}
                      className={`relative h-10 px-3 text-xs font-medium whitespace-nowrap ${
                        active ? 'text-brand-600 dark:text-brand-200' : 'text-muted hover:text-primary dark:hover:text-gray-100'
                      }`}
                    >
                      {s}
                      {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-500" />}
                    </button>
                  );
                })}
              </div>
              <DataTable
                columns={cols}
                rows={candidates}
                rowKey={(c) => String(c.id)}
                onRowClick={(c) => setSelectedCandId(c.id)}
                loading={loading}
                pagination={{ page, limit: 15, total, onPageChange: setPage }}
                emptyState={<EmptyState title="No candidates match current filters" />}
              />
            </Card>
          )}
        </div>
      ) : tab === 'jobs' ? (
        <JobsTab canWrite={canWrite} canPublish={canPublish} createTrigger={createJobSeq} departments={departments} designations={designations} onError={setError} />
      ) : (
        <EmployeeInterviewsPage embedded />
      )}

      <CandidateDrawer
        candidateId={selectedCandId}
        canWrite={canWrite}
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
          if (n) setNotice(n);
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
