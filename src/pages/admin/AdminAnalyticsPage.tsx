import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertCircle, Clock, Timer, Users } from 'lucide-react';
import {
  Card,
  DataTable,
  EmptyState,
  FormSelect,
  StatCard,
  StatCardSkeleton,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { ApiError, companyApi } from '@/lib/api';
import type { HiringTatData, HrActivityData } from '@/types';
import { formatRelativeTime } from '@/utils/format';

export function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [tat, setTat] = useState<HiringTatData | null>(null);
  const [activity, setActivity] = useState<HrActivityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tatRes, actRes] = await Promise.all([companyApi.hiringTat(), companyApi.hrActivity(days)]);
      setTat(tatRes);
      setActivity(actRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const jobColumns: Column<HiringTatData['per_job'][number]>[] = [
    {
      key: 'title',
      header: 'Job Requisition',
      sortable: true,
      render: (j) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{j.title}</p>
          <p className="text-xs font-mono text-muted">{j.job_code}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (j) => <StatusBadge tone={j.status === 'OPEN' ? 'success' : 'neutral'}>{j.status}</StatusBadge>,
    },
    {
      key: 'candidates',
      header: 'Candidates',
      align: 'right',
      render: (j) => <span className="font-mono">{j.candidates}</span>,
    },
    {
      key: 'hired',
      header: 'Hired',
      align: 'right',
      render: (j) => <span className="font-mono">{j.hired}</span>,
    },
    {
      key: 'avg_days_to_hire',
      header: 'Avg Days to Hire',
      align: 'right',
      render: (j) => (
        <span className="font-mono">{j.avg_days_to_hire != null ? `${j.avg_days_to_hire}d` : '—'}</span>
      ),
    },
  ];

  const hrColumns: Column<HrActivityData['per_hr'][number]>[] = [
    {
      key: 'full_name',
      header: 'HR Manager',
      render: (h) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{h.full_name}</p>
          <p className="text-xs font-mono text-muted">{h.email}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Total Actions',
      align: 'right',
      sortable: true,
      render: (h) => <span className="font-mono font-semibold">{h.actions}</span>,
    },
    {
      key: 'creates',
      header: 'Creates / Updates / Deletes',
      align: 'right',
      render: (h) => (
        <span className="font-mono text-xs text-muted">
          {Number(h.creates ?? 0)} / {Number(h.updates ?? 0)} / {Number(h.deletes ?? 0)}
        </span>
      ),
    },
    {
      key: 'last_action_at',
      header: 'Last Active',
      align: 'right',
      render: (h) => (
        <span className="text-xs font-mono text-muted">
          {h.last_action_at ? formatRelativeTime(h.last_action_at) : 'No actions'}
        </span>
      ),
    },
  ];

  const maxStageHours = Math.max(1, ...(tat?.stage_durations ?? []).map((s) => Number(s.avg_hours ?? 0)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Hiring TAT & HR Metrics</h1>
          <p className="text-sm text-muted mt-0.5">
            Track recruitment turnaround, approval SLAs, and per-HR operational activity.
          </p>
        </div>
        <div className="w-40">
          <FormSelect
            value={String(days)}
            onChange={(e) => setDays(Number(e.target.value))}
            options={[
              { label: 'Last 7 days', value: '7' },
              { label: 'Last 30 days', value: '30' },
              { label: 'Last 90 days', value: '90' },
            ]}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {loading && !tat ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Avg Time to Fill"
            value={tat?.time_to_fill?.avg_days_to_fill != null ? `${tat.time_to_fill.avg_days_to_fill} days` : '—'}
            icon={<Timer size={18} />}
            accent="brand"
            footnote={`${tat?.time_to_fill?.closed_jobs ?? 0} closed requisitions`}
          />
          <StatCard
            label="HR Users Tracked"
            value={String(activity?.per_hr.length ?? 0)}
            icon={<Users size={18} />}
            accent="accent"
            footnote={`Window: ${activity?.window_days ?? days} days`}
          />
          <StatCard
            label="HR Actions Logged"
            value={String((activity?.per_hr ?? []).reduce((s, h) => s + Number(h.actions ?? 0), 0))}
            icon={<Activity size={18} />}
            accent="success"
            footnote="Across audit trail"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Pipeline Stage Durations" subtitle="Average hours candidates spend in each stage">
          {!tat?.stage_durations.length ? (
            <EmptyState title="No stage transitions yet" description="Candidate movement history populates stage durations." />
          ) : (
            <div className="space-y-3.5">
              {tat.stage_durations.map((s) => {
                const pct = Math.min(100, Math.round((Number(s.avg_hours) / maxStageHours) * 100));
                return (
                  <div key={s.stage}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono font-medium text-primary dark:text-gray-200">{s.stage}</span>
                      <span className="font-mono text-muted">
                        {s.avg_hours}h avg ({s.samples} samples)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title="Approval Turnaround SLA" subtitle="Average decision time by request type">
          {!tat?.approval_turnaround.length ? (
            <EmptyState title="No decided approvals yet" description="Turnaround times appear after approvals are decided." />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800">
              {tat.approval_turnaround.map((a) => (
                <div key={a.request_type} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-brand-500" />
                    <span className="font-mono font-medium">{a.request_type}</span>
                  </div>
                  <div className="font-mono text-muted">
                    <span className="font-semibold text-primary dark:text-gray-100">
                      {a.avg_decision_hours != null ? `${a.avg_decision_hours}h` : '—'}
                    </span>{' '}
                    ({a.decided} decided)
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card padded={false} title="Per-Job Hiring TAT" subtitle="Candidate volume and days to hire">
        <DataTable
          columns={jobColumns}
          rows={tat?.per_job ?? []}
          rowKey={(j) => String(j.job_id)}
          loading={loading}
          emptyState={<EmptyState title="No job requisitions yet" />}
        />
      </Card>

      <Card padded={false} title="Per-HR Activity Scorecard" subtitle={`Activity over the last ${days} days`}>
        <DataTable
          columns={hrColumns}
          rows={activity?.per_hr ?? []}
          rowKey={(h) => String(h.user_id)}
          loading={loading}
          emptyState={<EmptyState title="No HR accounts yet" />}
        />
      </Card>

      {activity && activity.daily.length > 0 && (
        <Card title="Daily HR Mutation Volume" subtitle={`Day-by-day HR actions over last ${days} days`}>
          <div className="space-y-2">
            {activity.daily.map((d) => {
              const max = Math.max(1, ...activity.daily.map((x) => Number(x.actions)));
              const pct = Math.round((Number(d.actions) / max) * 100);
              return (
                <div key={d.day} className="flex items-center gap-3 text-xs">
                  <span className="font-mono text-muted w-24 shrink-0">{d.day}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div className="h-full rounded-full bg-accent-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="font-mono font-semibold w-10 text-right">{d.actions}</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
