import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, IndianRupee, Plus, X } from 'lucide-react';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  FormInput,
  FormSelect,
  StatCard,
  StatCardSkeleton,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { ApiError, superadminApi } from '@/lib/api';
import type { RevenueSummary, SubscriptionInvoiceRow, SuperadminTenantRow } from '@/types';
import { formatDate, formatINR } from '@/utils/format';

const invoiceTone: Record<SubscriptionInvoiceRow['status'], 'neutral' | 'info' | 'success' | 'error'> = {
  DRAFT: 'neutral',
  ISSUED: 'info',
  PAID: 'success',
  OVERDUE: 'error',
  VOID: 'neutral',
};

export function BillingInvoicesPage() {
  const [revenue, setRevenue] = useState<RevenueSummary | null>(null);
  const [invoices, setInvoices] = useState<SubscriptionInvoiceRow[]>([]);
  const [tenants, setTenants] = useState<SuperadminTenantRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [payTarget, setPayTarget] = useState<SubscriptionInvoiceRow | null>(null);
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');

  const [issueOpen, setIssueOpen] = useState(false);
  const [issueTenantId, setIssueTenantId] = useState('');
  const [issueAmount, setIssueAmount] = useState('');
  const [issueTax, setIssueTax] = useState('0');
  const [periodStart, setPeriodStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [periodEnd, setPeriodEnd] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });

  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rev, invRes, tenantRes] = await Promise.all([
        superadminApi.revenue(),
        superadminApi.invoices({
          page,
          limit: 15,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
        }),
        superadminApi.tenants({ page: 1, limit: 100 }),
      ]);
      setRevenue(rev);
      setInvoices(invRes.data);
      setTotal(invRes.meta.total);
      setTenants(tenantRes.data);
      if (!issueTenantId && tenantRes.data[0]) setIssueTenantId(String(tenantRes.data[0].id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load billing data.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, issueTenantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePay = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await superadminApi.payInvoice(payTarget.id, {
        payment_method: payMethod.trim(),
        payment_reference: payRef.trim() || undefined,
      });
      setPayTarget(null);
      setPayRef('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to record invoice payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssue = async (e: FormEvent) => {
    e.preventDefault();
    if (!issueTenantId) return;
    setSubmitting(true);
    setError(null);
    try {
      await superadminApi.createInvoice(Number(issueTenantId), {
        amount: Number(issueAmount),
        tax_amount: Number(issueTax || 0),
        period_start: periodStart,
        period_end: periodEnd,
        due_date: dueDate || undefined,
      });
      setIssueOpen(false);
      setIssueAmount('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to issue invoice.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column<SubscriptionInvoiceRow>[] = [
    {
      key: 'invoice_number',
      header: 'Invoice',
      render: (i) => (
        <div>
          <p className="font-mono text-xs font-semibold text-primary dark:text-gray-100">{i.invoice_number}</p>
          <p className="text-xs text-muted">{i.tenant_name}</p>
        </div>
      ),
    },
    {
      key: 'period_start',
      header: 'Period',
      render: (i) => (
        <span className="text-xs font-mono text-muted">
          {formatDate(i.period_start)} → {formatDate(i.period_end)}
        </span>
      ),
    },
    {
      key: 'total_amount',
      header: 'Total',
      align: 'right',
      sortable: true,
      render: (i) => <span className="font-mono font-medium">{formatINR(i.total_amount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (i) => <StatusBadge tone={invoiceTone[i.status]}>{i.status}</StatusBadge>,
    },
    {
      key: 'due_date',
      header: 'Due / Paid',
      render: (i) => (
        <span className="text-xs font-mono text-muted">
          {i.paid_at ? `Paid ${formatDate(i.paid_at)}` : `Due ${formatDate(i.due_date)}`}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (i) =>
        i.status === 'ISSUED' || i.status === 'OVERDUE' ? (
          <Button size="sm" variant="secondary" onClick={() => setPayTarget(i)}>
            Mark Paid
          </Button>
        ) : (
          <span className="text-xs text-muted font-mono">{i.payment_method ?? '—'}</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Billing & Subscription Invoices</h1>
          <p className="text-sm text-muted mt-0.5">
            Track collected revenue, issue tenant invoices, and mark invoices paid to extend subscriptions.
          </p>
        </div>
        <Button leftIcon={<Plus size={16} />} onClick={() => setIssueOpen(true)}>
          Issue Invoice
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {loading && !revenue ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Collected Revenue"
            value={formatINR(revenue?.totals.collected ?? 0)}
            icon={<CheckCircle2 size={18} />}
            accent="success"
          />
          <StatCard
            label="Outstanding"
            value={formatINR(revenue?.totals.outstanding ?? 0)}
            icon={<CreditCard size={18} />}
            accent="warning"
            footnote="Issued & overdue invoices"
          />
          <StatCard
            label="Active Plan MRR"
            value={formatINR((revenue?.by_plan ?? []).reduce((acc, p) => acc + Number(p.mrr ?? 0), 0))}
            icon={<IndianRupee size={18} />}
            accent="brand"
            footnote={(revenue?.by_plan ?? []).map((p) => `${p.plan_code}: ${p.tenants}`).join(' · ') || 'No active plans'}
          />
        </div>
      )}

      <Card padded={false} title="Invoices" subtitle={`${total} total invoices`}>
        <div className="flex items-center gap-1 px-5 pt-2 border-b border-border dark:border-gray-800 overflow-x-auto">
          {(['ALL', 'ISSUED', 'OVERDUE', 'PAID'] as const).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setPage(1);
                  setStatusFilter(st);
                }}
                className={`relative h-10 px-3 text-xs font-medium ${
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
          rows={invoices}
          rowKey={(i) => String(i.id)}
          loading={loading}
          pagination={{ page, limit: 15, total, onPageChange: setPage }}
          emptyState={<EmptyState title="No invoices found" description="Issue a subscription invoice to a tenant to get started." />}
        />
      </Card>

      {(revenue?.monthly?.length ?? 0) > 0 && (
        <Card title="Monthly Collected Revenue" subtitle="Paid subscription collections by month">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {revenue!.monthly.map((m) => (
              <div key={m.month} className="rounded-xl border border-border dark:border-gray-800 px-3 py-2.5">
                <p className="text-[11px] font-mono text-muted">{m.month}</p>
                <p className="text-sm font-semibold font-mono text-primary dark:text-gray-100 mt-0.5">
                  {formatINR(m.revenue)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {payTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPayTarget(null)} />
          <form
            onSubmit={handlePay}
            className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Mark Invoice Paid</h3>
              <button type="button" onClick={() => setPayTarget(null)} className="text-muted">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-muted">
              Marking <span className="font-mono font-semibold">{payTarget.invoice_number}</span> ({formatINR(payTarget.total_amount)}) as paid will automatically extend and activate{' '}
              <strong>{payTarget.tenant_name}</strong>'s subscription through {formatDate(payTarget.period_end)}.
            </p>
            <FormSelect
              label="Payment Method"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              options={[
                { label: 'Bank Transfer / NEFT', value: 'BANK_TRANSFER' },
                { label: 'UPI', value: 'UPI' },
                { label: 'Card', value: 'CARD' },
                { label: 'Manual / Cheque', value: 'MANUAL' },
              ]}
            />
            <FormInput
              label="Payment Reference (optional)"
              placeholder="UTR / Transaction ID"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary" isLoading={submitting}>
                Confirm Payment
              </Button>
            </div>
          </form>
        </div>
      )}

      {issueOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setIssueOpen(false)} />
          <form
            onSubmit={handleIssue}
            className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Issue Subscription Invoice</h3>
              <button type="button" onClick={() => setIssueOpen(false)} className="text-muted">
                <X size={18} />
              </button>
            </div>
            <FormSelect
              label="Tenant"
              required
              value={issueTenantId}
              onChange={(e) => setIssueTenantId(e.target.value)}
              options={tenants.map((t) => ({ label: `${t.name} (${t.plan_code})`, value: String(t.id) }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormInput
                label="Amount (INR)"
                type="number"
                required
                min={1}
                value={issueAmount}
                onChange={(e) => setIssueAmount(e.target.value)}
              />
              <FormInput
                label="Tax Amount"
                type="number"
                min={0}
                value={issueTax}
                onChange={(e) => setIssueTax(e.target.value)}
              />
              <FormInput
                label="Period Start"
                type="date"
                required
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
              <FormInput
                label="Period End"
                type="date"
                required
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
              <FormInput
                label="Due Date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIssueOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={submitting}>
                Create Invoice
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
