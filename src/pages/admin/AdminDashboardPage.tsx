import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Briefcase, CalendarDays, ClipboardCheck, Users } from 'lucide-react';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  FormSelect,
  SlideOverDrawer,
  StatCard,
  StatCardSkeleton,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError, companyApi } from '@/lib/api';
import type { ApprovalRequestRow, AuditLogRow, CompanyDashboardData } from '@/types';
import { formatDateTime, formatRelativeTime } from '@/utils/format';
import { ApprovalDetailDrawer } from './ApprovalDetailDrawer';

const APPROVAL_TYPES = ['ALL', 'PAYROLL_SIGNOFF', 'SALARY_REVISION', 'JOB_REQUISITION', 'OFFER', 'TERMINATION'] as const;

export function AdminDashboardPage() {
  const { tenant } = useAuth();
  const [stats, setStats] = useState<CompanyDashboardData | null>(null);
  const [audits, setAudits] = useState<AuditLogRow[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditEntity, setAuditEntity] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [selectedAudit, setSelectedAudit] = useState<AuditLogRow | null>(null);

  const [approvals, setApprovals] = useState<ApprovalRequestRow[]>([]);
  const [approvalStatus, setApprovalStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [approvalType, setApprovalType] = useState<string>('ALL');
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequestRow | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, auditRes, appRes] = await Promise.all([
        companyApi.dashboard(),
        companyApi.audit({
          page: auditPage,
          limit: 15,
          entity: auditEntity.trim() || undefined,
          action: auditAction.trim() || undefined,
        }),
        companyApi.approvals({
          page: 1,
          limit: 30,
          status: approvalStatus,
          request_type: approvalType === 'ALL' ? undefined : approvalType,
        }),
      ]);
      setStats(dash);
      setAudits(auditRes.data);
      setAuditTotal(auditRes.meta.total);
      setApprovals(appRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load executive dashboard.');
    } finally {
      setLoading(false);
    }
  }, [auditPage, auditEntity, auditAction, approvalStatus, approvalType]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecide = async (id: number, decision: 'APPROVED' | 'REJECTED', remarks?: string) => {
    setError(null);
    try {
      await companyApi.decideApproval(id, decision, remarks);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to process approval.');
      throw err;
    }
  };

  const auditColumns: Column<AuditLogRow>[] = [
    {
      key: 'actor_name',
      header: 'Actor & Action',
      sortable: true,
      render: (a) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary dark:text-gray-100 truncate">
            {a.actor_name ?? 'System'}
          </p>
          <p className="text-xs font-mono text-muted truncate">{a.action}</p>
        </div>
      ),
    },
    {
      key: 'entity',
      header: 'Target',
      render: (a) => (
        <span className="text-xs font-mono text-muted">
          {a.entity}
          {a.entity_id != null ? ` #${a.entity_id}` : ''}
        </span>
      ),
    },
    {
      key: 'actor_role',
      header: 'Role',
      render: (a) => <StatusBadge tone="neutral">{a.actor_role ?? 'SYSTEM'}</StatusBadge>,
    },
    {
      key: 'created_at',
      header: 'When',
      align: 'right',
      render: (a) => <span className="text-xs text-muted font-mono">{formatRelativeTime(a.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Executive Dashboard</h1>
        <p className="text-sm text-muted mt-0.5">
          Organization health, HR audit activity, and sign-off queue for {tenant?.name ?? 'your company'}.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center justify-between gap-3 text-xs text-error-700 dark:text-error-100">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <Button size="sm" variant="outline" onClick={load}>
            Retry
          </Button>
        </div>
      )}

      {loading && !stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Active Headcount"
            value={String(stats?.headcount ?? 0)}
            icon={<Users size={18} />}
            accent="brand"
            footnote={`${stats?.on_notice ?? 0} on notice`}
          />
          <StatCard
            label="Pending Approvals"
            value={String(stats?.pending_approvals ?? 0)}
            icon={<ClipboardCheck size={18} />}
            accent="warning"
            footnote="Payroll, offers & exits"
          />
          <StatCard
            label="Open Requisitions"
            value={String(stats?.open_jobs ?? 0)}
            icon={<Briefcase size={18} />}
            accent="success"
            footnote={`${stats?.active_candidates ?? 0} active candidates`}
          />
          <StatCard
            label="Pending Leaves"
            value={String(stats?.pending_leaves ?? 0)}
            icon={<CalendarDays size={18} />}
            accent="accent"
            footnote="Across organization"
          />
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-6">
        <Card
          padded={false}
          title="HR Activity & Audit Log"
          subtitle={`${auditTotal} recorded events (click a row to inspect JSON)`}
          action={
            <div className="flex items-center gap-2">
              <input
                placeholder="Entity prefix…"
                value={auditEntity}
                onChange={(e) => { setAuditPage(1); setAuditEntity(e.target.value); }}
                className="w-28 h-8 px-2.5 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono"
              />
              <input
                placeholder="Action…"
                value={auditAction}
                onChange={(e) => { setAuditPage(1); setAuditAction(e.target.value); }}
                className="w-32 h-8 px-2.5 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono"
              />
            </div>
          }
        >
          <DataTable
            columns={auditColumns}
            rows={audits}
            rowKey={(a) => String(a.id)}
            onRowClick={setSelectedAudit}
            loading={loading}
            pagination={{ page: auditPage, limit: 15, total: auditTotal, onPageChange: setAuditPage }}
            emptyState={
              <EmptyState title="No audit events yet" description="HR mutations will be logged here automatically." />
            }
          />
        </Card>

        <Card
          padded={false}
          title="Centralized Approval Queue"
          subtitle="Click an item to inspect payload and decide"
          action={
            <StatusBadge tone={approvals.length > 0 && approvalStatus === 'PENDING' ? 'warning' : 'neutral'} dot={approvalStatus === 'PENDING'}>
              {approvals.length} {approvalStatus.toLowerCase()}
            </StatusBadge>
          }
        >
          <div className="px-5 py-3 border-b border-border dark:border-gray-800 grid grid-cols-2 gap-2">
            <FormSelect
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value as 'PENDING' | 'APPROVED' | 'REJECTED')}
              options={[
                { label: 'Pending', value: 'PENDING' },
                { label: 'Approved', value: 'APPROVED' },
                { label: 'Rejected', value: 'REJECTED' },
              ]}
            />
            <FormSelect
              value={approvalType}
              onChange={(e) => setApprovalType(e.target.value)}
              options={APPROVAL_TYPES.map((t) => ({ label: t === 'ALL' ? 'All types' : t, value: t }))}
            />
          </div>

          {approvals.length === 0 ? (
            <EmptyState title="No items in queue" description="All filtered approval requests are clear." />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800">
              {approvals.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedApproval(a)}
                  className="w-full text-left px-5 py-3.5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone={a.request_type === 'PAYROLL_SIGNOFF' ? 'accent' : 'brand'}>
                        {a.request_type}
                      </StatusBadge>
                      {Boolean(a.overdue) && <StatusBadge tone="error">Overdue</StatusBadge>}
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-primary dark:text-gray-100 truncate">{a.title}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {a.requested_by} · {formatRelativeTime(a.requested_at)}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-brand-600 dark:text-brand-200 shrink-0 mt-1">
                    Inspect →
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      <ApprovalDetailDrawer
        approval={selectedApproval}
        onClose={() => setSelectedApproval(null)}
        onDecide={handleDecide}
      />

      <SlideOverDrawer
        open={Boolean(selectedAudit)}
        onClose={() => setSelectedAudit(null)}
        title={selectedAudit?.action}
        subtitle={selectedAudit ? `${selectedAudit.entity} · ${formatDateTime(selectedAudit.created_at)}` : ''}
      >
        {selectedAudit && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-border dark:border-gray-800 p-3 space-y-1 font-mono">
              <p>Actor: {selectedAudit.actor_name ?? 'System'} ({selectedAudit.actor_role ?? '—'})</p>
              <p>Entity: {selectedAudit.entity} {selectedAudit.entity_id != null ? `#${selectedAudit.entity_id}` : ''}</p>
              <p>IP: {selectedAudit.ip_address ?? '—'}</p>
            </div>
            <div>
              <p className="font-semibold mb-1.5">Old Data</p>
              <pre className="rounded-lg bg-gray-50 dark:bg-gray-950 border border-border dark:border-gray-800 p-3 overflow-x-auto font-mono text-[11px]">
                {JSON.stringify(selectedAudit.old_data ?? null, null, 2)}
              </pre>
            </div>
            <div>
              <p className="font-semibold mb-1.5">New Data</p>
              <pre className="rounded-lg bg-gray-50 dark:bg-gray-950 border border-border dark:border-gray-800 p-3 overflow-x-auto font-mono text-[11px]">
                {JSON.stringify(selectedAudit.new_data ?? null, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
