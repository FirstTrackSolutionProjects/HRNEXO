import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { Button, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { ApiError, publicCareersApi } from '@/lib/api';
import type { PublicCareersJob, PublicCareersResponse } from '@/types';
import { formatDate } from '@/utils/format';

export function CareersPage() {
  const { companySlug = '', jobId } = useParams<{ companySlug: string; jobId?: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<PublicCareersResponse | null>(null);
  const [redirectToken, setRedirectToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKind, setErrorKind] = useState<'disabled' | 'network' | null>(null);
  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const load = useCallback(async () => {
    if (!companySlug) {
      setData(null);
      setErrorKind('disabled');
      setUnavailableMsg('Invalid careers URL.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setUnavailableMsg(null);
    setErrorKind(null);
    setRedirectToken(null);
    try {
      const board = await publicCareersApi.company(companySlug);
      setData(board);
      if (jobId) {
        const hit = (board.jobs ?? []).find((j) => String(j.id) === String(jobId));
        if (hit?.apply_token) {
          setRedirectToken(hit.apply_token);
        } else {
          const single = await publicCareersApi.job(companySlug, Number(jobId));
          if (single.job.apply_token) {
            setRedirectToken(single.job.apply_token);
          }
        }
      }
    } catch (err) {
      setData(null);
      if (err instanceof ApiError && (err.status === 404 || err.code === 'NOT_FOUND')) {
        setErrorKind('disabled');
        setUnavailableMsg(err.message);
      } else {
        setErrorKind('network');
        setUnavailableMsg(err instanceof ApiError ? err.message : 'Unable to reach Careers portal right now.');
      }
    } finally {
      setLoading(false);
    }
  }, [companySlug, jobId]);

  useEffect(() => {
    load();
  }, [load]);

  if (redirectToken) {
    return <Navigate to={`/apply/${redirectToken}?source=CAREERS_PAGE&careers=${encodeURIComponent(companySlug)}`} replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas dark:bg-gray-950 p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          <Skeleton className="h-36 w-full" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (unavailableMsg || !data) {
    return (
      <div className="min-h-screen bg-canvas dark:bg-gray-950 flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center space-y-4">
          <EmptyState
            icon={<Briefcase size={24} />}
            title={errorKind === 'network' ? 'Unable to Load Careers Page' : 'Careers Page Not Active'}
            description={unavailableMsg ?? 'This company does not currently have a public careers portal enabled.'}
          />
          <div className="flex items-center justify-center gap-3">
            {errorKind === 'network' && (
              <Button size="sm" variant="outline" onClick={load} leftIcon={<RefreshCw size={13} />}>
                Retry
              </Button>
            )}
            <Link to="/login" className="text-xs font-medium text-brand-600 dark:text-brand-300 hover:underline inline-block">
              HR Nexo Workspace Sign In →
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  const depts = Array.from(new Set(jobs.map((j) => j.department_name).filter((x): x is string => Boolean(x))));
  const filteredJobs = jobs.filter((j) => {
    if (deptFilter && j.department_name !== deptFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        j.title.toLowerCase().includes(q) ||
        (j.skills ?? '').toLowerCase().includes(q) ||
        (j.work_location ?? '').toLowerCase().includes(q) ||
        (j.department_name ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openJobPortal = (j: PublicCareersJob) => {
    if (j.apply_token) {
      navigate(`/apply/${j.apply_token}?source=CAREERS_PAGE&careers=${encodeURIComponent(companySlug)}`);
    }
  };

  return (
    <div className="min-h-screen bg-canvas dark:bg-gray-950 text-primary dark:text-gray-100">
      <header className="border-b border-border dark:border-gray-800 bg-card dark:bg-gray-900">
        <div className="max-w-5xl mx-auto px-6 py-8 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0">
                <Building2 size={24} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight">{data.company.name}</h1>
                  <StatusBadge tone="brand">Careers</StatusBadge>
                </div>
                {data.company.tagline && <p className="text-sm font-medium text-brand-600 dark:text-brand-300 mt-0.5">{data.company.tagline}</p>}
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted mt-1.5">
                  {data.company.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} /> {data.company.location}
                    </span>
                  )}
                  {data.company.website && (
                    <a href={data.company.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                      {data.company.website} <ExternalLink size={11} />
                    </a>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Briefcase size={12} /> {jobs.length} Open Role{jobs.length === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            </div>
            <Link to="/login" className="text-xs text-muted hover:text-primary">
              Employee Sign In →
            </Link>
          </div>
          {data.company.intro && <p className="text-sm text-muted max-w-3xl whitespace-pre-line">{data.company.intro}</p>}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search roles, skills, location..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs"
                />
              </div>
              {depts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDeptFilter('')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${!deptFilter ? 'bg-brand-500 text-white' : 'border border-border dark:border-gray-800 text-muted'}`}
                  >
                    All Departments
                  </button>
                  {depts.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDeptFilter(d)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${deptFilter === d ? 'bg-brand-500 text-white' : 'border border-border dark:border-gray-800 text-muted'}`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {filteredJobs.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Briefcase size={22} />}
                title={jobs.length === 0 ? 'No open roles published right now' : 'No matching openings right now'}
                description={
                  jobs.length === 0
                    ? `${data.company.name} currently has no active public listings. Check back soon or apply directly through a recruiter invite link.`
                    : 'Try adjusting your search keywords or department filter.'
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredJobs.map((j) => (
                <Card key={j.id} className="flex flex-col justify-between gap-4 hover:border-brand-400 transition-colors">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] text-muted">{j.job_code}</span>
                        <h3 className="text-base font-semibold mt-0.5">{j.title}</h3>
                      </div>
                      <StatusBadge tone={j.applications_closed ? 'neutral' : 'brand'}>
                        {j.applications_closed ? 'CLOSED' : (j.employment_type ?? 'FULL_TIME').replace(/_/g, ' ')}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-muted">
                      {[j.department_name, j.designation_title, j.work_location ?? 'Flexible'].filter(Boolean).join(' · ')}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted font-mono">
                      {(j.experience_min_years != null || j.experience_max_years != null) && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} /> {j.experience_min_years ?? 0}–{j.experience_max_years ?? '10+'} yrs
                        </span>
                      )}
                      {j.remaining_openings != null && (
                        <span className="inline-flex items-center gap-1">
                          <Users size={11} /> {j.remaining_openings} opening{j.remaining_openings === 1 ? '' : 's'}
                        </span>
                      )}
                      {j.application_deadline && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={11} /> By {formatDate(j.application_deadline)}
                        </span>
                      )}
                    </div>
                    {j.skills && <p className="text-xs text-muted line-clamp-1">Skills: {j.skills}</p>}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border dark:border-gray-800">
                    <span className="text-[11px] font-mono text-muted">
                      {j.applications_count ?? 0}/{j.max_applications ?? 200} applied
                    </span>
                    <Button size="sm" variant="secondary" disabled={!j.apply_token} onClick={() => openJobPortal(j)}>
                      View & Apply →
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
