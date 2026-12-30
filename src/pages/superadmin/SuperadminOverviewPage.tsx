import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Building2, IndianRupee, Mail, Sliders, Users } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmModal,
  DataTable,
  EmptyState,
  FormInput,
  StatCard,
  StatCardSkeleton,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiError, superadminApi } from '@/lib/api';
import type { PlanCode, SuperadminDashboardData, SuperadminTenantRow } from '@/types';
import { formatDate, formatINR } from '@/utils/format';
import { TenantOverrideDrawer } from './TenantOverrideDrawer';

const planTone: Record<PlanCode, 'neutral' | 'brand' | 'accent'> = {
  BASIC: 'neutral',
  PRO: 'brand',
  ENTERPRISE: 'accent',
};

const STATUS_FILTERS = ['ALL', 'ACTIVE', 'SUSPENDED'] as const;

export function SuperadminOverviewPage() {
  const [dashboard, setDashboard] = useState<SuperadminDashboardData | null>(null);
  const [tenants, setTenants] = useState<SuperadminTenantRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<number | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<SuperadminTenantRow | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [mutating, setMutating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, list] = await Promise.all([
        superadminApi.dashboard(),
        superadminApi.tenants({
          page,
          limit: 15,
          q: debouncedQuery || undefined,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
        }),
      ]);
      setDashboard(dash);
      setTenants(list.data);
      setTotal(list.meta.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load platform overview.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQuery, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleStatus = async () => {
    if (!confirmTarget) return;
    if (confirmTarget.status === 'ACTIVE' && suspendReason.trim().length < 3) {
      setError('Suspension reason must be at least 3 characters.');
      return;
    }
    setMutating(true);
    setError(null);
    try {
      if (confirmTarget.status === 'ACTIVE') {
        await superadminApi.suspendTenant(confirmTarget.id, suspendReason.trim());
      } else {
        await superadminApi.activateTenant(confirmTarget.id);
      }
      setConfirmTarget(null);
      setSuspendReason('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update tenant status.');
    } finally {
      setMutating(false);
    }
  };

  const columns: Column<SuperadminTenantRow>[] = [
    {
      key: 'name',
      header: 'Company',
      sortable: true,
      render: (t) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {t.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary dark:text-gray-100 truncate">{t.name}</p>
            <p className="text-xs text-muted truncate font-mono">
              #{t.id} · {t.subdomain}.hrnexo.app
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'plan_code',
      header: 'Plan',
      sortable: true,
      render: (t) => <StatusBadge tone={planTone[t.plan_code] ?? 'neutral'}>{t.plan_code}</StatusBadge>,
    },
    {
      key: 'employee_count',
      header: 'Employees',
      align: 'right',
      sortable: true,
      render: (t) => <span className="font-mono text-sm">{t.employee_count}</span>,
    },
    {
      key: 'subscription_status',
      header: 'Subscription',
      render: (t) => <StatusBadge tone={t.subscription_status === 'ACTIVE' ? 'success' : 'neutral'}>{t.subscription_status ?? 'TRIAL'}</StatusBadge>,
    },
    {
      key: 'created_at',
      header: 'Onboarded',
      sortable: true,
      render: (t) => <span className="text-xs text-muted font-mono">{formatDate(t.created_at)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <StatusBadge tone={t.status === 'ACTIVE' ? 'success' : 'error'} dot>
          {t.status}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (t) => (
        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" leftIcon={<Sliders size={13} />} onClick={() => setInspectId(t.id)}>
            Manage
          </Button>
          <Button
            size="sm"
            variant={t.status === 'ACTIVE' ? 'outline' : 'secondary'}
            onClick={() => {
              setSuspendReason('');
              setConfirmTarget(t);
            }}
          >
            {t.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ];

  const eq = dashboard?.email_queue;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Platform Overview & Tenants</h1>
        <p className="text-sm text-muted mt-0.5">Monitor MRR, email queue health, tenant status, and plan overrides.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center justify-between gap-3 text-xs text-error-700 dark:text-error-100">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <Button size="sm" variant="outline" onClick={loadData}>
            Retry
          </Button>
        </div>
      )}

      {loading && !dashboard ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Tenants"
            value={String(dashboard?.tenants.total ?? 0)}
            icon={<Building2 size={18} />}
            accent="brand"
            footnote={`${dashboard?.tenants.active ?? 0} active · ${dashboard?.tenants.suspended ?? 0} suspended · +${dashboard?.tenants.new_30d ?? 0} (30d)`}
          />
          <StatCard
            label="Monthly Recurring Revenue"
            value={formatINR(dashboard?.mrr ?? 0)}
            icon={<IndianRupee size={18} />}
            accent="success"
            footnote="Active subscriptions"
          />
          <StatCard
            label="Users & Employees"
            value={String(dashboard?.users.total_users ?? 0)}
            icon={<Users size={18} />}
            accent="accent"
            footnote={`${dashboard?.users.total_employees ?? 0} employee profiles`}
          />
          <StatCard
            label="Email Queue Health"
            value={`${Number(eq?.sent ?? 0)} sent`}
            icon={<Mail size={18} />}
            accent={Number(eq?.failed ?? 0) > 0 ? 'warning' : 'brand'}
            footnote={`${Number(eq?.queued ?? 0)} queued · ${Number(eq?.failed ?? 0)} failed`}
          />
        </div>
      )}

      <Card padded={false} title="Tenant Companies" subtitle={`${total} matching tenants`}>
        <div className="flex items-center gap-1 px-5 pt-2 border-b border-border dark:border-gray-800">
          {STATUS_FILTERS.map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setPage(1);
                  setStatusFilter(st);
                }}
                className={`relative h-10 px-3 text-xs font-medium transition-colors ${
                  active ? 'text-brand-600 dark:text-brand-200' : 'text-muted hover:text-primary dark:hover:text-gray-100'
                }`}
              >
                {st}
                {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-500" />}
              </button>
            );
          })}
        </div>

        <DataTable
          columns={columns}
          rows={tenants}
          rowKey={(t) => String(t.id)}
          onRowClick={(t) => setInspectId(t.id)}
          loading={loading}
          searchQuery={query}
          onSearchChange={(val) => {
            setPage(1);
            setQuery(val);
          }}
          searchPlaceholder="Search company or subdomain…"
          pagination={{ page, limit: 15, total, onPageChange: setPage }}
          emptyState={<EmptyState title="No tenants match" description="Adjust your search or status filter." />}
        />
      </Card>

      <TenantOverrideDrawer tenantId={inspectId} onClose={() => setInspectId(null)} onUpdated={loadData} />

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={confirmTarget?.status === 'ACTIVE' ? `Suspend ${confirmTarget.name}?` : `Activate ${confirmTarget?.name}?`}
        tone={confirmTarget?.status === 'ACTIVE' ? 'danger' : 'primary'}
        confirmLabel={confirmTarget?.status === 'ACTIVE' ? 'Suspend Tenant' : 'Activate Tenant'}
        isLoading={mutating}
        onConfirm={handleToggleStatus}
        onCancel={() => setConfirmTarget(null)}
        message={
          confirmTarget?.status === 'ACTIVE' ? (
            <div className="space-y-3">
              <p>All users for this company will immediately lose API access and active sessions will be revoked.</p>
              <FormInput
                label="Suspension reason"
                required
                placeholder="e.g. Overdue invoice or policy violation"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
              />
            </div>
          ) : (
            <p>Users belonging to {confirmTarget?.name} will regain access immediately.</p>
          )
        }
      />
    </div>
  );
}
