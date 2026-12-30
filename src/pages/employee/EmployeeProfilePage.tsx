import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Banknote, Calendar, Download, FileText, Laptop, LogOut, User } from 'lucide-react';
import { Button, Card, ConfirmModal, DataTable, EmptyState, FormInput, FormSelect, StatusBadge, type Column } from '@/components/ui';
import { ApiError, employeesApi } from '@/lib/api';
import { essApi } from '@/lib/employeePartnerApi';
import type { MyAssetRow, MyDocumentRow, MyPayslipRow, MyResignationRow } from '@/types/employee-partner';
import type { CareerEventRow, EmployeeRow } from '@/types/hr';
import { formatDate, formatINR } from '@/utils/format';

export function EmployeeProfilePage() {
  const [profile, setProfile] = useState<EmployeeRow | null>(null);
  const [payslips, setPayslips] = useState<MyPayslipRow[]>([]);
  const [docs, setDocs] = useState<MyDocumentRow[]>([]);
  const [assets, setAssets] = useState<MyAssetRow[]>([]);
  const [timeline, setTimeline] = useState<CareerEventRow[]>([]);
  const [resignation, setResignation] = useState<MyResignationRow | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [resCategory, setResCategory] = useState('BETTER_OPPORTUNITY');
  const [resLwd, setResLwd] = useState('');
  const [resReason, setResReason] = useState('');
  const [withdrawConfirm, setWithdrawConfirm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meProfile, p, d, a, tl, r] = await Promise.all([
        employeesApi.me().catch(() => null),
        essApi.myPayslips().catch(() => []),
        essApi.myDocuments().catch(() => []),
        essApi.myAssets().catch(() => []),
        essApi.myCareerTimeline().catch(() => []),
        essApi.myResignation().catch(() => null),
      ]);
      setProfile(meProfile as EmployeeRow | null);
      setPayslips(p);
      setDocs(d);
      setAssets(a);
      setTimeline(tl);
      setResignation(r);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load profile records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const downloadFile = async (blobPromise: Promise<Blob>, filename: string) => {
    const blob = await blobPromise;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyResignation = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await essApi.applyResignation({
        reason_category: resCategory,
        requested_last_working_day: resLwd || undefined,
        reason: resReason.trim() || undefined,
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit resignation.');
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    if (!resignation) return;
    setBusy(true);
    try {
      await essApi.withdrawResignation(resignation.id);
      setWithdrawConfirm(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to withdraw resignation.');
    } finally {
      setBusy(false);
    }
  };

  const slipCols: Column<MyPayslipRow>[] = [
    { key: 'period_year', header: 'Period', render: (p) => <span className="font-mono font-semibold">{p.period_year}-{String(p.period_month).padStart(2, '0')}</span> },
    { key: 'paid_days', header: 'Paid Days', align: 'center', render: (p) => <span className="font-mono text-xs">{p.paid_days}/{p.working_days}</span> },
    { key: 'gross_earnings', header: 'Gross', align: 'right', render: (p) => <span className="font-mono">{formatINR(p.gross_earnings)}</span> },
    { key: 'net_pay', header: 'Net Pay', align: 'right', render: (p) => <span className="font-mono font-semibold">{formatINR(p.net_pay)}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <Button size="sm" variant="outline" onClick={() => downloadFile(essApi.downloadPayslipPdf(p.id), `payslip-${p.period_year}-${p.period_month}.pdf`)} leftIcon={<Download size={13} />}>
          PDF
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Payslips, Letters, Assets & Resignation</h1>
        <p className="text-sm text-muted mt-0.5">Download released payslips and HR letters, review allocated assets, and manage exit status.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {profile && (
        <Card title="My Employment Profile" subtitle={`${profile.employee_code} · ${profile.designation_title ?? 'Member'}`} action={<User size={16} className="text-brand-500" />}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div><p className="text-muted">Full Name</p><p className="font-medium mt-0.5">{profile.first_name} {profile.last_name}</p></div>
            <div><p className="text-muted">Work Email</p><p className="font-mono mt-0.5 truncate">{profile.work_email}</p></div>
            <div><p className="text-muted">Department</p><p className="mt-0.5">{profile.department_name ?? '—'}</p></div>
            <div><p className="text-muted">Reporting Manager</p><p className="mt-0.5">{profile.manager_name ?? '—'}</p></div>
            <div><p className="text-muted">Date of Joining</p><p className="font-mono mt-0.5">{formatDate(profile.date_of_joining)}</p></div>
            <div><p className="text-muted">Location</p><p className="mt-0.5">{profile.work_location ?? '—'}</p></div>
            <div><p className="text-muted">Notice Period</p><p className="font-mono mt-0.5">{profile.notice_period_days ?? 30} days</p></div>
            <div><p className="text-muted">Status</p><StatusBadge tone={profile.status === 'ACTIVE' ? 'success' : 'warning'}>{profile.status}</StatusBadge></div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padded={false} title="Released Payslips" action={<Banknote size={16} className="text-brand-500" />}>
          <DataTable columns={slipCols} rows={payslips} rowKey={(p) => String(p.id)} loading={loading} emptyState={<EmptyState title="No released payslips yet" />} />
        </Card>

        <Card padded={false} title="My HR Letters" subtitle="Personal letters issued by HR" action={<FileText size={16} className="text-brand-500" />}>
          {docs.length === 0 ? (
            <EmptyState title="No HR letters available" />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800">
              {docs.map((d) => (
                <div key={d.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-medium text-primary dark:text-gray-100">{d.title}</p>
                    <p className="text-muted font-mono">{d.doc_type} · {formatDate(d.created_at)}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => downloadFile(essApi.downloadMyDocument(d.id), `${d.title}.pdf`)} leftIcon={<Download size={13} />}>PDF</Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padded={false} title="Allocated Company Assets" action={<Laptop size={16} className="text-muted" />}>
          {assets.length === 0 ? (
            <EmptyState title="No assets allocated" />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800 text-xs">
              {assets.map((a, i) => (
                <div key={`${a.asset_tag}-${i}`} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-primary dark:text-gray-100">{a.name} <span className="font-mono text-muted">({a.asset_tag})</span></p>
                    <p className="text-muted">Issued {formatDate(a.allocated_on)}</p>
                  </div>
                  <StatusBadge tone={a.returned_on ? 'neutral' : 'brand'}>{a.returned_on ? `Returned ${a.returned_on}` : 'Held'}</StatusBadge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Resignation & Notice Countdown" action={<LogOut size={16} className="text-muted" />}>
          {resignation && ['PENDING', 'ACCEPTED'].includes(resignation.status) ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <StatusBadge tone={resignation.status === 'ACCEPTED' ? 'warning' : 'info'} dot>{resignation.status}</StatusBadge>
                {resignation.notice_days_remaining != null && (
                  <span className="font-mono font-semibold text-base text-accent-600 dark:text-accent-200">
                    {resignation.notice_days_remaining} days remaining
                  </span>
                )}
              </div>
              <div className="rounded-lg border border-border dark:border-gray-800 p-3 space-y-1 font-mono">
                <p>Applied: {formatDate(resignation.applied_on)}</p>
                <p>Last Working Day: {formatDate(resignation.last_working_day)}</p>
                {resignation.hr_remarks && <p className="font-sans text-muted">HR: {resignation.hr_remarks}</p>}
              </div>
              <Button variant="outline" size="sm" onClick={() => setWithdrawConfirm(true)}>Withdraw Resignation</Button>
            </div>
          ) : (
            <form onSubmit={applyResignation} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <FormSelect label="Reason Category" value={resCategory} onChange={(e) => setResCategory(e.target.value)} options={[
                  { label: 'Better Opportunity', value: 'BETTER_OPPORTUNITY' }, { label: 'Higher Studies', value: 'HIGHER_STUDIES' }, { label: 'Relocation', value: 'RELOCATION' }, { label: 'Personal', value: 'PERSONAL' }, { label: 'Other', value: 'OTHER' },
                ]} />
                <FormInput label="Requested LWD (optional)" type="date" value={resLwd} onChange={(e) => setResLwd(e.target.value)} />
              </div>
              <FormInput label="Remarks" value={resReason} onChange={(e) => setResReason(e.target.value)} placeholder="Optional message" />
              <Button type="submit" variant="danger" size="sm" isLoading={busy}>Submit Resignation</Button>
            </form>
          )}
        </Card>
      </div>

      {timeline.length > 0 && (
        <Card title="My Career Timeline">
          <ol className="relative border-l-2 border-border dark:border-gray-800 ml-2.5 space-y-3">
            {timeline.map((ev) => (
              <li key={ev.id} className="ml-5 relative text-xs">
                <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-brand-500 ring-4 ring-card dark:ring-gray-900" />
                <p className="font-semibold">{ev.event_type.replace(/_/g, ' ')}</p>
                <p className="text-muted font-mono flex items-center gap-1 mt-0.5"><Calendar size={11} /> {formatDate(ev.effective_date)}</p>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <ConfirmModal
        open={withdrawConfirm}
        title="Withdraw Resignation?"
        message="Your status will revert from ON_NOTICE back to ACTIVE."
        confirmLabel="Withdraw"
        isLoading={busy}
        onConfirm={withdraw}
        onCancel={() => setWithdrawConfirm(false)}
      />
    </div>
  );
}
