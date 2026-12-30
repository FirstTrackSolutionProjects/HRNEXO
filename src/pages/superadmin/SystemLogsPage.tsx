import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Mail, RotateCw, Send, ShieldCheck } from 'lucide-react';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  FormSelect,
  SlideOverDrawer,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { ApiError, superadminApi } from '@/lib/api';
import type { EmailHealthData, EmailLogRow, SuperadminAuditRow } from '@/types';
import { formatDateTime } from '@/utils/format';

const emailTone: Record<EmailLogRow['status'], 'neutral' | 'info' | 'success' | 'error' | 'warning'> = {
  QUEUED: 'warning',
  PROCESSING: 'info',
  SENT: 'success',
  FAILED: 'error',
  CANCELLED: 'neutral',
};

export function SystemLogsPage() {
  const [tab, setTab] = useState<'audit' | 'emails'>('audit');

  const [auditRows, setAuditRows] = useState<SuperadminAuditRow[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTenantId, setAuditTenantId] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [selectedAudit, setSelectedAudit] = useState<SuperadminAuditRow | null>(null);

  const [emailRows, setEmailRows] = useState<EmailLogRow[]>([]);
  const [emailTotal, setEmailTotal] = useState(0);
  const [emailPage, setEmailPage] = useState(1);
  const [emailStatus, setEmailStatus] = useState<string>('ALL');
  const [emailTenantId, setEmailTenantId] = useState('');
  const [emailHealth, setEmailHealth] = useState<EmailHealthData | null>(null);
  const [testTo, setTestTo] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [aud, eml, eh] = await Promise.all([
        superadminApi.auditLogs({
          page: auditPage,
          limit: 25,
          tenant_id: auditTenantId ? Number(auditTenantId) : undefined,
          action: auditAction.trim() || undefined,
        }),
        superadminApi.emailLogs({
          page: emailPage,
          limit: 25,
          status: emailStatus === 'ALL' ? undefined : emailStatus,
          tenant_id: emailTenantId ? Number(emailTenantId) : undefined,
        }),
        superadminApi.emailHealth().catch(() => null),
      ]);
      setAuditRows(aud.data);
      setAuditTotal(aud.meta.total);
      setEmailRows(eml.data);
      setEmailTotal(eml.meta.total);
      if (eh) setEmailHealth(eh);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load system logs.');
    } finally {
      setLoading(false);
    }
  }, [auditPage, auditTenantId, auditAction, emailPage, emailStatus, emailTenantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRetryEmail = async (id: number) => {
    setRetryingId(id);
    setError(null);
    try {
      await superadminApi.retryEmail(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to requeue email.');
    } finally {
      setRetryingId(null);
    }
  };

  const auditColumns: Column<SuperadminAuditRow>[] = [
    {
      key: 'action',
      header: 'Action',
      render: (a) => (
        <div>
          <p className="font-mono text-xs font-semibold text-primary dark:text-gray-100">{a.action}</p>
          <p className="text-xs text-muted">
            {a.entity}
            {a.entity_id != null ? ` #${a.entity_id}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'actor_email',
      header: 'Actor',
      render: (a) => (
        <div>
          <p className="text-xs font-mono">{a.actor_email ?? 'system'}</p>
          <p className="text-[11px] text-muted">{a.actor_role ?? 'SYSTEM'}</p>
        </div>
      ),
    },
    {
      key: 'tenant_id',
      header: 'Tenant',
      render: (a) => <span className="font-mono text-xs">{a.tenant_id ? `#${a.tenant_id}` : 'PLATFORM'}</span>,
    },
    {
      key: 'created_at',
      header: 'Timestamp',
      align: 'right',
      render: (a) => <span className="font-mono text-xs text-muted">{formatDateTime(a.created_at)}</span>,
    },
  ];

  const emailColumns: Column<EmailLogRow>[] = [
    {
      key: 'to_email',
      header: 'Recipient & Subject',
      render: (m) => (
        <div className="min-w-0 max-w-xs">
          <p className="text-sm font-medium text-primary dark:text-gray-100 truncate">{m.to_email}</p>
          <p className="text-xs text-muted truncate">{m.subject}</p>
          {m.last_error && <p className="text-[11px] text-error mt-0.5 truncate">{m.last_error}</p>}
        </div>
      ),
    },
    {
      key: 'template_key',
      header: 'Template',
      render: (m) => <span className="font-mono text-xs">{m.template_key}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => (
        <StatusBadge tone={emailTone[m.status]} dot={m.status === 'QUEUED'}>
          {m.status}
        </StatusBadge>
      ),
    },
    {
      key: 'attempts',
      header: 'Attempts',
      align: 'center',
      render: (m) => (
        <span className="font-mono text-xs">
          {m.attempts}/{m.max_attempts}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Queued / Sent',
      render: (m) => <span className="font-mono text-xs text-muted">{formatDateTime(m.sent_at ?? m.created_at)}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (m) =>
        m.status === 'FAILED' || m.status === 'CANCELLED' ? (
          <Button
            size="sm"
            variant="outline"
            leftIcon={<RotateCw size={13} />}
            isLoading={retryingId === m.id}
            onClick={() => handleRetryEmail(m.id)}
          >
            Retry
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">System Audit & Email Queue Logs</h1>
          <p className="text-sm text-muted mt-0.5">
            Inspect global cross-tenant audit trails and monitor outbound `email_logs` delivery.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
              tab === 'audit' ? 'bg-brand-500 text-white' : 'text-muted hover:text-primary dark:hover:text-gray-100'
            }`}
          >
            <ShieldCheck size={14} /> Audit Logs ({auditTotal})
          </button>
          <button
            type="button"
            onClick={() => setTab('emails')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
              tab === 'emails' ? 'bg-brand-500 text-white' : 'text-muted hover:text-primary dark:hover:text-gray-100'
            }`}
          >
            <Mail size={14} /> Email Queue ({emailTotal})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {tab === 'audit' ? (
        <Card
          padded={false}
          title="Global Audit Log"
          subtitle="Click any row to inspect old/new JSON snapshots"
          action={
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Tenant ID"
                value={auditTenantId}
                onChange={(e) => { setAuditPage(1); setAuditTenantId(e.target.value); }}
                className="w-24 h-9 px-2.5 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono"
              />
              <input
                placeholder="Action (exact)"
                value={auditAction}
                onChange={(e) => { setAuditPage(1); setAuditAction(e.target.value); }}
                className="w-36 h-9 px-2.5 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono"
              />
            </div>
          }
        >
          <DataTable
            columns={auditColumns}
            rows={auditRows}
            rowKey={(a) => String(a.id)}
            onRowClick={setSelectedAudit}
            loading={loading}
            pagination={{ page: auditPage, limit: 25, total: auditTotal, onPageChange: setAuditPage }}
            emptyState={<EmptyState title="No audit logs yet" />}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {emailHealth && (
            <Card title="Mailing Service Health" subtitle={`${emailHealth.transport.mode}${emailHealth.transport.host ? ` · ${emailHealth.transport.host}:${emailHealth.transport.port}` : ''}`}>
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge tone={emailHealth.transport.smtp_ok ? 'success' : emailHealth.transport.configured ? 'error' : 'warning'}>
                    {emailHealth.transport.smtp_ok ? 'SMTP Verified' : emailHealth.transport.configured ? 'SMTP Error' : 'DEV_LOG Mode'}
                  </StatusBadge>
                  <span className="font-mono">Queued: {emailHealth.stats.queued}</span>
                  <span className="font-mono">Sent: {emailHealth.stats.sent} ({emailHealth.stats.sent_smtp} SMTP)</span>
                  <span className="font-mono text-error">Failed: {emailHealth.stats.failed}</span>
                  <span className="text-muted">{emailHealth.transport.limitation}</span>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!testTo.trim()) return;
                    setTestBusy(true);
                    setError(null);
                    setInfoMsg(null);
                    try {
                      const out = await superadminApi.testEmail(testTo.trim());
                      setInfoMsg(`Test email #${out.email_id}: ${out.record.status} (${out.record.delivery_mode})`);
                      await load();
                    } catch (err) {
                      setError(err instanceof ApiError ? err.message : 'Test email failed.');
                    } finally {
                      setTestBusy(false);
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="email"
                    required
                    placeholder="Diagnostic recipient..."
                    value={testTo}
                    onChange={(e) => setTestTo(e.target.value)}
                    className="h-9 px-2.5 rounded-lg border border-border dark:border-gray-700 bg-surface dark:bg-gray-900 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline" isLoading={testBusy} leftIcon={<Send size={12} />}>
                    Send Test
                  </Button>
                </form>
              </div>
              {infoMsg && <p className="text-xs text-success mt-2">{infoMsg}</p>}
            </Card>
          )}
          <Card
            padded={false}
            title="Outbound Email Queue"
          subtitle="Queued, sent, and failed transactional emails"
          action={
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Tenant ID"
                value={emailTenantId}
                onChange={(e) => { setEmailPage(1); setEmailTenantId(e.target.value); }}
                className="w-24 h-9 px-2.5 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono"
              />
              <div className="w-40">
                <FormSelect
                  value={emailStatus}
                  onChange={(e) => {
                    setEmailPage(1);
                    setEmailStatus(e.target.value);
                  }}
                  options={[
                    { label: 'All statuses', value: 'ALL' },
                    { label: 'QUEUED (Pending)', value: 'QUEUED' },
                    { label: 'SENT', value: 'SENT' },
                    { label: 'FAILED', value: 'FAILED' },
                    { label: 'PROCESSING', value: 'PROCESSING' },
                  ]}
                />
              </div>
            </div>
          }
        >
          <DataTable
            columns={emailColumns}
            rows={emailRows}
            rowKey={(m) => String(m.id)}
            loading={loading}
            pagination={{ page: emailPage, limit: 25, total: emailTotal, onPageChange: setEmailPage }}
            emptyState={<EmptyState title="No email logs found" />}
          />
        </Card>
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(selectedAudit)}
        onClose={() => setSelectedAudit(null)}
        title={selectedAudit?.action}
        subtitle={selectedAudit ? `${selectedAudit.entity} · ${formatDateTime(selectedAudit.created_at)}` : ''}
      >
        {selectedAudit && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-border dark:border-gray-800 p-3 space-y-1 font-mono">
              <p>Actor: {selectedAudit.actor_email ?? 'System'} ({selectedAudit.actor_role ?? '—'})</p>
              <p>Tenant: {selectedAudit.tenant_id ?? 'PLATFORM'}</p>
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
