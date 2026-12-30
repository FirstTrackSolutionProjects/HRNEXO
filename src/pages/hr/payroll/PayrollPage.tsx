import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Banknote, Calculator, Check, CheckCircle2, Download, Edit2, Plus, Send, Users, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, StatCard, type Column } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import { hrPayrollApi } from '@/lib/hrApi';
import type { PayrollRunRow, PayslipRow } from '@/types/hr';
import { formatINR } from '@/utils/format';
import { PayslipAdjustModal } from './PayslipAdjustModal';

const STEPS: Array<{ key: PayrollRunRow['status']; label: string }> = [
  { key: 'DRAFT', label: '1. Draft' },
  { key: 'CALCULATED', label: '2. Calculated' },
  { key: 'PENDING_SIGNOFF', label: '3. Admin Sign-off' },
  { key: 'APPROVED', label: '4. Approved' },
  { key: 'PAID', label: '5. Paid & Emailed' },
];

export function PayrollPage() {
  const { role } = useAuth();
  const canWrite = role === 'HR';

  const [runs, setRuns] = useState<PayrollRunRow[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [activeRun, setActiveRun] = useState<PayrollRunRow | null>(null);
  const [payslips, setPayslips] = useState<PayslipRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [notes, setNotes] = useState('');

  const [adjustTarget, setAdjustTarget] = useState<PayslipRow | null>(null);
  const [markPaidConfirm, setMarkPaidConfirm] = useState(false);
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [skippedList, setSkippedList] = useState<Array<{ employee_id: number; reason: string }>>([]);

  const loadRunDetail = useCallback(async (runId: number) => {
    const detail = await hrPayrollApi.runDetail(runId);
    setActiveRun(detail.run);
    setPayslips(detail.payslips);
  }, []);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await hrPayrollApi.runs();
      setRuns(list);
      const targetId = selectedRunId && list.some((r) => r.id === selectedRunId) ? selectedRunId : list[0]?.id ?? null;
      setSelectedRunId(targetId);
      if (targetId) await loadRunDetail(targetId);
      else {
        setActiveRun(null);
        setPayslips([]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load payroll runs.');
    } finally {
      setLoading(false);
    }
  }, [selectedRunId, loadRunDetail]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const createRun = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await hrPayrollApi.createRun({ year: Number(year), month: Number(month), notes: notes.trim() || undefined });
      setCreateOpen(false);
      setSelectedRunId(created.id);
      await loadRuns();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create payroll run.');
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (action: 'calculate' | 'submit' | 'paid' | 'cancel') => {
    if (!activeRun) return;
    setBusy(true);
    setError(null);
    setInfoMsg(null);
    try {
      if (action === 'calculate') {
        const res = await hrPayrollApi.calculate(activeRun.id);
        setSkippedList(res.skipped ?? []);
        setInfoMsg(`Calculated ${res.employees} payslips (${res.skipped.length} skipped without active compensation).`);
      } else if (action === 'submit') {
        await hrPayrollApi.submit(activeRun.id);
        setInfoMsg('Submitted to Company Admin approval queue.');
      } else if (action === 'paid') {
        const res = await hrPayrollApi.markPaid(activeRun.id, paidOn || undefined);
        setMarkPaidConfirm(false);
        setInfoMsg(res.note);
      } else if (action === 'cancel') {
        await hrPayrollApi.cancel(activeRun.id);
      }
      await loadRuns();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Payroll action failed.');
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = async (p: PayslipRow) => {
    const blob = await hrPayrollApi.downloadPayslipPdf(p.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payslip-${p.employee_code}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const slipCols: Column<PayslipRow>[] = [
    {
      key: 'first_name',
      header: 'Employee',
      render: (p) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{p.first_name} {p.last_name}</p>
          <p className="text-xs font-mono text-muted">{p.employee_code}</p>
        </div>
      ),
    },
    {
      key: 'paid_days',
      header: 'Paid / LOP',
      align: 'center',
      render: (p) => <span className="font-mono text-xs">{p.paid_days}/{p.working_days}d ({p.lop_days} LOP)</span>,
    },
    { key: 'gross_earnings', header: 'Gross', align: 'right', render: (p) => <span className="font-mono">{formatINR(p.gross_earnings)}</span> },
    { key: 'pf_employee', header: 'PF (12%) / ESI', align: 'right', render: (p) => <span className="font-mono text-xs text-muted">{formatINR(p.pf_employee)} / {formatINR(p.esi_employee)}</span> },
    { key: 'tds', header: 'PT / TDS', align: 'right', render: (p) => <span className="font-mono text-xs text-muted">{formatINR(p.professional_tax)} / {formatINR(p.tds)}</span> },
    { key: 'reimbursements_amount', header: 'Reimb.', align: 'right', render: (p) => <span className="font-mono text-xs">{formatINR(p.reimbursements_amount)}</span> },
    { key: 'net_pay', header: 'Net Pay', align: 'right', render: (p) => <span className="font-mono font-semibold">{formatINR(p.net_pay)}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1">
          {canWrite && activeRun?.status === 'CALCULATED' && (
            <Button size="sm" variant="ghost" onClick={() => setAdjustTarget(p)} title="Edit TDS / PT / Other">
              <Edit2 size={13} />
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => downloadPdf(p)} title="Download PDF">
            <Download size={13} />
          </Button>
        </div>
      ),
    },
  ];

  const stepIndex = activeRun ? STEPS.findIndex((s) => s.key === activeRun.status) : -1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Payroll Engine</h1>
          <p className="text-sm text-muted mt-0.5">5-step monthly payroll cycle with statutory PF/ESI, LOP, reimbursements, and PDF delivery.</p>
        </div>
        <div className="flex items-center gap-2">
          {runs.length > 0 && (
            <div className="w-48">
              <FormSelect
                value={String(selectedRunId ?? '')}
                onChange={(e) => setSelectedRunId(Number(e.target.value))}
                options={runs.map((r) => ({
                  label: `${r.period_year}-${String(r.period_month).padStart(2, '0')} (${r.status})`,
                  value: String(r.id),
                }))}
              />
            </div>
          )}
          {canWrite && (
            <Button leftIcon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
              New Run
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {infoMsg && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:bg-success-700/20 px-4 py-3 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} /> <span>{infoMsg}</span>
        </div>
      )}

      {activeRun ? (
        <>
          <Card>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {STEPS.map((s, idx) => {
                const done = stepIndex > idx || (activeRun.status === 'PAID' && idx === 4);
                const current = stepIndex === idx;
                return (
                  <div
                    key={s.key}
                    className={`rounded-lg border px-3 py-2 text-xs flex items-center gap-2 ${
                      done
                        ? 'border-success-100 bg-success-50 text-success-700 dark:bg-success-700/20 dark:text-success-100 dark:border-success-700'
                        : current
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-100'
                          : 'border-border dark:border-gray-800 text-muted'
                    }`}
                  >
                    {done ? <Check size={13} /> : null}
                    <span className="font-medium truncate">{s.label}</span>
                  </div>
                );
              })}
            </div>

            {canWrite && (
              <div className="mt-4 pt-4 border-t border-border dark:border-gray-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted font-mono">
                  Run #{activeRun.id} · Status: {activeRun.status}
                </span>
                <div className="flex flex-wrap gap-2">
                  {['DRAFT', 'CALCULATED'].includes(activeRun.status) && (
                    <>
                      <Button size="sm" variant="secondary" isLoading={busy} onClick={() => runAction('calculate')} leftIcon={<Calculator size={14} />}>
                        {activeRun.status === 'DRAFT' ? 'Calculate Payroll' : 'Recalculate'}
                      </Button>
                      <Button size="sm" variant="ghost" isLoading={busy} onClick={() => runAction('cancel')}>
                        Cancel Run
                      </Button>
                    </>
                  )}
                  {activeRun.status === 'CALCULATED' && (
                    <Button size="sm" isLoading={busy} onClick={() => runAction('submit')} leftIcon={<Send size={14} />}>
                      Submit for Admin Sign-off
                    </Button>
                  )}
                  {activeRun.status === 'APPROVED' && (
                    <Button size="sm" isLoading={busy} onClick={() => setMarkPaidConfirm(true)} leftIcon={<CheckCircle2 size={14} />}>
                      Mark Paid & Queue PDFs
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Employees Processed" value={String(activeRun.employee_count)} icon={<Users size={18} />} accent="brand" footnote={`${activeRun.working_days} working days`} />
            <StatCard label="Total Gross" value={formatINR(activeRun.total_gross)} icon={<Banknote size={18} />} accent="accent" footnote={`Deductions: ${formatINR(activeRun.total_deductions)}`} />
            <StatCard label="Total Net Payable" value={formatINR(activeRun.total_net)} icon={<CheckCircle2 size={18} />} accent="success" />
          </div>

          <Card padded={false} title="Payslips" subtitle={`${payslips.length} generated slips`}>
            {skippedList.length > 0 && (
              <div className="mx-5 mt-3 rounded-lg border border-warning-200 bg-warning-50 dark:bg-warning-700/15 px-3 py-2 text-xs text-warning-800 dark:text-warning-100">
                <p className="font-semibold mb-1">Skipped Employees ({skippedList.length}):</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {skippedList.map((s) => (
                    <li key={s.employee_id}>Employee #{s.employee_id}: {s.reason}</li>
                  ))}
                </ul>
              </div>
            )}
            <DataTable
              columns={slipCols}
              rows={payslips}
              rowKey={(p) => String(p.id)}
              loading={loading}
              emptyState={<EmptyState title="No payslips calculated yet" description="Click Calculate Payroll above to compute employee slips." />}
            />
          </Card>
        </>
      ) : (
        <Card>
          <EmptyState title="No payroll runs yet" description="Create a monthly payroll run to compute salaries and statutory deductions." />
        </Card>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCreateOpen(false)} />
          <form onSubmit={createRun} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Create Monthly Payroll Run</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-muted"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Year" type="number" required min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} />
              <FormInput label="Month (1-12)" type="number" required min={1} max={12} value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
            <FormInput label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>Create Draft</Button>
            </div>
          </form>
        </div>
      )}

      {activeRun && (
        <PayslipAdjustModal
          runId={activeRun.id}
          payslip={adjustTarget}
          onClose={() => setAdjustTarget(null)}
          onSaved={() => loadRunDetail(activeRun.id)}
        />
      )}

      {markPaidConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMarkPaidConfirm(false)} />
          <div className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Mark Payroll Run as Paid?</h3>
              <button type="button" onClick={() => setMarkPaidConfirm(false)} className="text-muted"><X size={18} /></button>
            </div>
            <p className="text-xs text-muted">
              This settles included APPROVED reimbursements and queues background payslip PDF generation and email delivery to employees.
            </p>
            <FormInput
              label="Paid On Date"
              type="date"
              required
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setMarkPaidConfirm(false)}>Cancel</Button>
              <Button variant="secondary" isLoading={busy} onClick={() => runAction('paid')}>Mark Paid</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
