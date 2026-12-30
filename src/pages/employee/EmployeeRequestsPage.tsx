import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, Receipt, Upload, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, StatusBadge, type Column } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { essApi } from '@/lib/employeePartnerApi';
import type { MyReimbursementRow } from '@/types/employee-partner';
import type { HolidayRow, LeaveRequestRow, LeaveTypeRow } from '@/types/hr';
import { formatDate, formatINR } from '@/utils/format';

const DOW_MAP = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function EmployeeRequestsPage() {
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeRow[]>([]);
  const [leaveHistory, setLeaveHistory] = useState<Array<LeaveRequestRow & { code: string }>>([]);
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [weeklyOffs, setWeeklyOffs] = useState<Set<string>>(new Set(['SAT', 'SUN']));
  const [claims, setClaims] = useState<MyReimbursementRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Leave form
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfSession, setHalfSession] = useState<'FIRST' | 'SECOND'>('FIRST');
  const [leaveReason, setLeaveReason] = useState('');

  // Reimbursement form
  const [category, setCategory] = useState('TRAVEL');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receipt, setReceipt] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [types, reqs, hols, pol, clms] = await Promise.all([
        essApi.leaveTypes().catch(() => []),
        essApi.myLeaveRequests().catch(() => []),
        essApi.holidays().catch(() => []),
        essApi.attendancePolicy().catch(() => null),
        essApi.myReimbursements().catch(() => []),
      ]);
      setLeaveTypes(types.filter((t) => t.is_active));
      if (!leaveTypeId && types[0]) setLeaveTypeId(String(types[0].id));
      setLeaveHistory(reqs);
      setHolidays(hols);
      if (pol?.weekly_off_days) {
        setWeeklyOffs(new Set(pol.weekly_off_days.split(',').map((s) => s.trim().toUpperCase())));
      }
      setClaims(clms);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load requests.');
    } finally {
      setLoading(false);
    }
  }, [leaveTypeId]);

  useEffect(() => {
    load();
  }, [load]);

  const workingDaysCount = useMemo(() => {
    if (!fromDate || !toDate || toDate < fromDate) return 0;
    const holSet = new Set(holidays.filter((h) => !h.is_optional).map((h) => h.holiday_date));
    let count = 0;
    const cur = new Date(`${fromDate}T00:00:00Z`);
    const end = new Date(`${toDate}T00:00:00Z`);
    for (let i = 0; cur <= end && i < 365; i++) {
      const iso = cur.toISOString().slice(0, 10);
      const dow = DOW_MAP[cur.getUTCDay()];
      if (!weeklyOffs.has(dow) && !holSet.has(iso)) count++;
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return isHalfDay ? count * 0.5 : count;
  }, [fromDate, toDate, isHalfDay, holidays, weeklyOffs]);

  const submitLeave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await essApi.applyLeave({
        leave_type_id: Number(leaveTypeId),
        from_date: fromDate,
        to_date: isHalfDay ? fromDate : toDate,
        is_half_day: isHalfDay,
        half_day_session: isHalfDay ? halfSession : undefined,
        reason: leaveReason.trim() || undefined,
      });
      setInfo('Leave request submitted.');
      setLeaveReason('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to apply leave.');
    } finally {
      setBusy(false);
    }
  };

  const cancelLeave = async (id: number) => {
    setBusy(true);
    setError(null);
    try {
      await essApi.cancelLeave(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to cancel leave.');
    } finally {
      setBusy(false);
    }
  };

  const submitClaim = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('title', title.trim());
      fd.append('amount', amount);
      fd.append('expense_date', expenseDate);
      if (receipt) fd.append('receipt', receipt);
      await essApi.submitReimbursement(fd);
      setInfo('Reimbursement claim submitted.');
      setTitle('');
      setAmount('');
      setReceipt(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit claim.');
    } finally {
      setBusy(false);
    }
  };

  const leaveCols: Column<LeaveRequestRow & { code: string }>[] = [
    { key: 'leave_type', header: 'Type', render: (r) => <StatusBadge tone="brand">{r.code}</StatusBadge> },
    { key: 'from_date', header: 'Dates', render: (r) => <span className="font-mono text-xs">{r.from_date} → {r.to_date} ({r.days}d)</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge tone={r.status === 'APPROVED' ? 'success' : r.status === 'REJECTED' ? 'error' : 'warning'}>{r.status}</StatusBadge> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) =>
        ['PENDING', 'APPROVED'].includes(r.status) ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => cancelLeave(r.id)} leftIcon={<X size={13} className="text-error" />}>
            Cancel
          </Button>
        ) : null,
    },
  ];

  const claimCols: Column<MyReimbursementRow>[] = [
    { key: 'title', header: 'Claim', render: (c) => <div><p className="font-medium">{c.title}</p><p className="text-xs text-muted">{c.category} · {formatDate(c.expense_date)}</p></div> },
    { key: 'amount', header: 'Amount', align: 'right', render: (c) => <span className="font-mono font-medium">{formatINR(c.amount)}</span> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge tone={c.status === 'PAID' ? 'success' : c.status === 'APPROVED' ? 'brand' : c.status === 'REJECTED' ? 'error' : 'warning'}>{c.status}</StatusBadge> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Leaves & Reimbursements</h1>
        <p className="text-sm text-muted mt-0.5">Apply for leave with automatic working-day calculation or submit expense claims.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}
      {info && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:border-success-700/60 dark:bg-success-700/20 px-4 py-3 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} /> <span>{info}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Apply for Leave" subtitle="Excludes weekly offs & company holidays" action={<CalendarDays size={16} className="text-brand-500" />}>
          <form onSubmit={submitLeave} className="space-y-3">
            <FormSelect label="Leave Type" required value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)} options={leaveTypes.map((t) => ({ label: `${t.name} (${t.code})`, value: String(t.id) }))} />
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="From Date" type="date" required value={fromDate} onChange={(e) => { setFromDate(e.target.value); if (isHalfDay || !toDate) setToDate(e.target.value); }} />
              <FormInput label="To Date" type="date" required disabled={isHalfDay} value={isHalfDay ? fromDate : toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={isHalfDay} onChange={(e) => { setIsHalfDay(e.target.checked); if (e.target.checked && fromDate) setToDate(fromDate); }} />
                Half-day leave
              </label>
              {isHalfDay && (
                <div className="w-40">
                  <FormSelect value={halfSession} onChange={(e) => setHalfSession(e.target.value as 'FIRST' | 'SECOND')} options={[{ label: 'First Half', value: 'FIRST' }, { label: 'Second Half', value: 'SECOND' }]} />
                </div>
              )}
              <StatusBadge tone="brand">Computed: {workingDaysCount} day(s)</StatusBadge>
            </div>
            <FormInput label="Reason" value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Optional note for manager / HR" />
            <Button type="submit" variant="secondary" isLoading={busy} disabled={workingDaysCount <= 0}>Submit Leave</Button>
          </form>
        </Card>

        <Card title="Submit Reimbursement Claim" subtitle="Approved claims are reimbursed in payroll or out-of-band" action={<Receipt size={16} className="text-accent-500" />}>
          <form onSubmit={submitClaim} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Category" value={category} onChange={(e) => setCategory(e.target.value)} options={[
                { label: 'Travel', value: 'TRAVEL' }, { label: 'Food', value: 'FOOD' }, { label: 'Internet', value: 'INTERNET' }, { label: 'Medical', value: 'MEDICAL' }, { label: 'Equipment', value: 'EQUIPMENT' }, { label: 'Other', value: 'OTHER' },
              ]} />
              <FormInput label="Expense Date" type="date" required value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
            </div>
            <FormInput label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Client visit cab / Broadband bill" />
            <FormInput label="Amount (INR)" type="number" step="0.01" min={1} required value={amount} onChange={(e) => setAmount(e.target.value)} />
            <div>
              <label className="block text-xs font-medium mb-1">Receipt (PDF/PNG/JPG)</label>
              <label className="flex items-center gap-2 h-10 px-3 rounded-lg border border-dashed border-border dark:border-gray-700 text-xs text-muted cursor-pointer hover:border-brand-400">
                <Upload size={14} />
                <span className="truncate">{receipt ? receipt.name : 'Choose receipt file (optional)'}</span>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
              </label>
            </div>
            <Button type="submit" isLoading={busy}>Submit Claim</Button>
          </form>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padded={false} title="My Leave History">
          <DataTable columns={leaveCols} rows={leaveHistory} rowKey={(r) => String(r.id)} loading={loading} emptyState={<EmptyState title="No leave requests yet" />} />
        </Card>
        <Card padded={false} title="My Reimbursement Claims">
          <DataTable columns={claimCols} rows={claims} rowKey={(c) => String(c.id)} loading={loading} emptyState={<EmptyState title="No claims submitted yet" />} />
        </Card>
      </div>
    </div>
  );
}
