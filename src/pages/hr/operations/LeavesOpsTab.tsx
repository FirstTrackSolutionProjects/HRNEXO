import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Calendar, Check, Edit2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, StatusBadge, type Column } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrEmployeesApi, hrLeavesApi } from '@/lib/hrApi';
import type { LeaveBalanceRow } from '@/types';
import type { EmployeeRow, HolidayRow, LeaveRequestRow, LeaveTypeRow } from '@/types/hr';

interface LeavesOpsTabProps {
  canWrite: boolean;
  onError: (msg: string | null) => void;
  onInfo: (msg: string | null) => void;
}

export function LeavesOpsTab({ canWrite, onError, onInfo }: LeavesOpsTabProps) {
  const [types, setTypes] = useState<LeaveTypeRow[]>([]);
  const [requests, setRequests] = useState<LeaveRequestRow[]>([]);
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [reqStatus, setReqStatus] = useState('PENDING');
  const [reqFrom, setReqFrom] = useState('');
  const [reqTo, setReqTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [ltOpen, setLtOpen] = useState(false);
  const [editLt, setEditLt] = useState<LeaveTypeRow | null>(null);
  const [ltCode, setLtCode] = useState('');
  const [ltName, setLtName] = useState('');
  const [ltQuota, setLtQuota] = useState('12');
  const [ltAccrual, setLtAccrual] = useState<'YEARLY' | 'MONTHLY'>('YEARLY');
  const [ltCarryForward, setLtCarryForward] = useState(true);
  const [ltMaxCf, setLtMaxCf] = useState('5');
  const [ltPaid, setLtPaid] = useState(true);

  const [decideModal, setDecideModal] = useState<{ id: number; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [decideRemarks, setDecideRemarks] = useState('');

  const [balEmpId, setBalEmpId] = useState('');
  const [empBalances, setEmpBalances] = useState<LeaveBalanceRow[]>([]);
  const [adjTypeId, setAdjTypeId] = useState('');
  const [adjDays, setAdjDays] = useState('1');
  const [adjReason, setAdjReason] = useState('');

  const [holDate, setHolDate] = useState('');
  const [holName, setHolName] = useState('');

  const loadBalances = useCallback(async (empId: string) => {
    if (!empId) {
      setEmpBalances([]);
      return;
    }
    const bals = await hrLeavesApi.employeeBalances(Number(empId), new Date().getFullYear());
    setEmpBalances(bals);
    if (bals[0] && !adjTypeId) setAdjTypeId(String(bals[0].leave_type_id));
  }, [adjTypeId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, r, h, emps] = await Promise.all([
        hrLeavesApi.types(),
        hrLeavesApi.requests({
          status: reqStatus || undefined,
          from: reqFrom || undefined,
          to: reqTo || undefined,
          limit: 50,
        }),
        hrLeavesApi.holidays(),
        hrEmployeesApi.list({ page: 1, limit: 100 }),
      ]);
      setTypes(t);
      setRequests(r.data);
      setHolidays(h);
      setEmployees(emps.data);
      const firstEmpId = balEmpId || (emps.data[0] ? String(emps.data[0].id) : '');
      if (!balEmpId && firstEmpId) setBalEmpId(firstEmpId);
      if (firstEmpId) await loadBalances(firstEmpId);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to load leave operations.');
    } finally {
      setLoading(false);
    }
  }, [reqStatus, reqFrom, reqTo, balEmpId, loadBalances, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const initBalances = async () => {
    setBusy(true);
    onError(null);
    try {
      const yr = new Date().getFullYear();
      const res = await hrLeavesApi.initBalances(yr);
      onInfo(`Initialized ${res.created} leave balance rows (with carry-forward) for ${res.year}.`);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Failed to initialize balances.');
    } finally {
      setBusy(false);
    }
  };

  const decideReq = async () => {
    if (!decideModal) return;
    setBusy(true);
    try {
      await hrLeavesApi.decideRequest(decideModal.id, {
        decision: decideModal.decision,
        remarks: decideRemarks.trim() || undefined,
      });
      setDecideModal(null);
      setDecideRemarks('');
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Failed to update leave request.');
    } finally {
      setBusy(false);
    }
  };

  const openCreateType = () => {
    setEditLt(null);
    setLtCode('');
    setLtName('');
    setLtQuota('12');
    setLtAccrual('YEARLY');
    setLtCarryForward(true);
    setLtMaxCf('5');
    setLtPaid(true);
    setLtOpen(true);
  };

  const openEditType = (t: LeaveTypeRow) => {
    setEditLt(t);
    setLtCode(t.code);
    setLtName(t.name);
    setLtQuota(String(t.annual_quota));
    setLtAccrual(t.accrual_type);
    setLtCarryForward(Boolean(t.carry_forward_allowed));
    setLtMaxCf(String(t.max_carry_forward));
    setLtPaid(Boolean(t.is_paid));
    setLtOpen(true);
  };

  const saveType = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        code: ltCode.trim().toUpperCase(),
        name: ltName.trim(),
        annual_quota: Number(ltQuota),
        accrual_type: ltAccrual,
        carry_forward_allowed: ltCarryForward,
        max_carry_forward: Number(ltMaxCf || 0),
        is_paid: ltPaid,
      };
      if (editLt) {
        await hrLeavesApi.updateType(editLt.id, body);
      } else {
        await hrLeavesApi.createType(body);
      }
      setLtOpen(false); setEditLt(null); setLtCode(''); setLtName('');
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Failed to save leave type.');
    } finally {
      setBusy(false);
    }
  };

  const adjustBalance = async (e: FormEvent) => {
    e.preventDefault();
    if (!balEmpId || !adjTypeId || !adjReason.trim()) return;
    setBusy(true);
    try {
      await hrLeavesApi.adjustBalance({
        employee_id: Number(balEmpId),
        leave_type_id: Number(adjTypeId),
        year: new Date().getFullYear(),
        days: Number(adjDays),
        reason: adjReason.trim(),
      });
      setAdjReason('');
      onInfo('Leave balance adjusted.');
      await loadBalances(balEmpId);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Failed to adjust balance.');
    } finally {
      setBusy(false);
    }
  };

  const addHoliday = async (e: FormEvent) => {
    e.preventDefault();
    await hrLeavesApi.createHoliday({ holiday_date: holDate, name: holName.trim(), is_optional: false });
    setHolDate(''); setHolName('');
    await load();
  };

  const reqCols: Column<LeaveRequestRow>[] = [
    { key: 'first_name', header: 'Employee', render: (r) => (
      <div className="flex flex-wrap items-center gap-1.5">
        <span>{r.first_name} {r.last_name} <span className="font-mono text-xs text-muted">({r.employee_code})</span></span>
        {r.hr_acting_manager && <StatusBadge tone="info">HR Acting Manager</StatusBadge>}
      </div>
    ) },
    { key: 'leave_type', header: 'Type', render: (r) => <StatusBadge tone="brand">{r.leave_type}</StatusBadge> },
    { key: 'from_date', header: 'Dates', render: (r) => <span className="font-mono text-xs">{r.from_date} → {r.to_date} ({r.days}d)</span> },
    { key: 'reason', header: 'Reason', render: (r) => <span className="text-xs text-muted truncate max-w-xs block">{r.reason ?? '—'}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge tone={r.status === 'APPROVED' ? 'success' : r.status === 'REJECTED' ? 'error' : 'warning'}>{r.status}</StatusBadge> },
    ...(canWrite
      ? [{
          key: 'actions',
          header: '',
          align: 'right' as const,
          render: (r: LeaveRequestRow) =>
            r.status === 'PENDING' ? (
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => { setDecideRemarks(''); setDecideModal({ id: r.id, decision: 'APPROVED' }); }}><Check size={13} className="text-success" /></Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => { setDecideRemarks(''); setDecideModal({ id: r.id, decision: 'REJECTED' }); }}><X size={13} className="text-error" /></Button>
              </div>
            ) : null,
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <Card
        padded={false}
        title="Leave Requests Supervision"
        subtitle={`${requests.length} requests`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" className="h-8 px-2 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono" value={reqFrom} onChange={(e) => setReqFrom(e.target.value)} />
            <input type="date" className="h-8 px-2 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono" value={reqTo} onChange={(e) => setReqTo(e.target.value)} />
            <div className="w-36">
              <FormSelect
                value={reqStatus}
                onChange={(e) => setReqStatus(e.target.value)}
                options={[
                  { label: 'All statuses', value: '' },
                  { label: 'PENDING', value: 'PENDING' },
                  { label: 'APPROVED', value: 'APPROVED' },
                  { label: 'REJECTED', value: 'REJECTED' },
                  { label: 'CANCELLED', value: 'CANCELLED' },
                ]}
              />
            </div>
            {canWrite && (
              <Button size="sm" variant="secondary" isLoading={busy} onClick={initBalances} leftIcon={<RefreshCw size={13} />}>
                Init Year Balances
              </Button>
            )}
          </div>
        }
      >
        <DataTable columns={reqCols} rows={requests} rowKey={(r) => String(r.id)} loading={loading} emptyState={<EmptyState title="No leave requests" />} />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Leave Types"
          action={canWrite && <Button size="sm" variant="outline" onClick={openCreateType} leftIcon={<Plus size={13} />}>Add Type</Button>}
        >
          <div className="divide-y divide-border dark:divide-gray-800 text-xs">
            {types.map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold">{t.name}</span> <span className="font-mono text-muted">({t.code})</span>
                  <p className="text-muted">{t.accrual_type} · {t.is_paid ? 'Paid' : 'Unpaid'} {t.carry_forward_allowed ? `· CF max ${t.max_carry_forward}` : ''}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge tone="brand">{t.annual_quota}d / yr</StatusBadge>
                  {canWrite && (
                    <Button size="sm" variant="ghost" onClick={() => openEditType(t)} title="Edit Leave Type"><Edit2 size={13} /></Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Holiday Calendar" action={<Calendar size={15} className="text-muted" />}>
          <div className="space-y-3">
            <div className="divide-y divide-border dark:divide-gray-800 text-xs max-h-56 overflow-y-auto">
              {holidays.map((h) => (
                <div key={h.id} className="py-2 flex items-center justify-between">
                  <span><span className="font-mono text-muted mr-2">{h.holiday_date}</span><strong>{h.name}</strong></span>
                  {canWrite && <button type="button" onClick={() => hrLeavesApi.deleteHoliday(h.id).then(load)} className="text-error"><Trash2 size={13} /></button>}
                </div>
              ))}
            </div>
            {canWrite && (
              <form onSubmit={addHoliday} className="flex gap-2 pt-2 border-t border-border dark:border-gray-800">
                <FormInput type="date" required value={holDate} onChange={(e) => setHolDate(e.target.value)} />
                <FormInput placeholder="Holiday name" required value={holName} onChange={(e) => setHolName(e.target.value)} />
                <Button type="submit" size="sm" variant="secondary"><Plus size={14} /></Button>
              </form>
            )}
          </div>
        </Card>
      </div>

      <Card
        title="Employee Leave Balance Inspector & Adjuster"
        subtitle="Inspect any employee's current year quota & apply manual adjustments"
        action={
          <div className="w-56">
            <FormSelect
              value={balEmpId}
              onChange={(e) => {
                setBalEmpId(e.target.value);
                loadBalances(e.target.value);
              }}
              options={employees.map((e) => ({ label: `${e.first_name} ${e.last_name} (${e.employee_code})`, value: String(e.id) }))}
            />
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {empBalances.map((b) => (
              <div key={b.leave_type_id} className="rounded-xl border border-border dark:border-gray-800 p-3 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{b.leave_type}</span>
                  <span className="font-mono text-muted">{b.code}</span>
                </div>
                <p className="text-base font-mono font-semibold text-brand-600 dark:text-brand-200 mt-1">{Number(b.available).toFixed(1)}d avail</p>
                <p className="text-muted font-mono">Used {b.used} · Adj {b.adjusted}</p>
              </div>
            ))}
          </div>
          {canWrite && empBalances.length > 0 && (
            <form onSubmit={adjustBalance} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end pt-2 border-t border-border dark:border-gray-800">
              <FormSelect label="Leave Type" value={adjTypeId} onChange={(e) => setAdjTypeId(e.target.value)} options={empBalances.map((b) => ({ label: `${b.leave_type} (${b.code})`, value: String(b.leave_type_id) }))} />
              <FormInput label="Days (+ / -)" type="number" step="0.5" required value={adjDays} onChange={(e) => setAdjDays(e.target.value)} />
              <FormInput label="Reason" required value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Comp-off grant" />
              <Button type="submit" variant="secondary" isLoading={busy}>Adjust Balance</Button>
            </form>
          )}
        </div>
      </Card>

      {ltOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setLtOpen(false)} />
          <form onSubmit={saveType} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">{editLt ? `Edit Leave Type (${editLt.code})` : 'New Leave Type'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Code" required disabled={Boolean(editLt)} value={ltCode} onChange={(e) => setLtCode(e.target.value.toUpperCase())} placeholder="WFH" className="font-mono" />
              <FormInput label="Name" required value={ltName} onChange={(e) => setLtName(e.target.value)} placeholder="Comp Off" />
              <FormInput label="Annual Quota" type="number" required value={ltQuota} onChange={(e) => setLtQuota(e.target.value)} />
              <FormSelect label="Accrual" value={ltAccrual} onChange={(e) => setLtAccrual(e.target.value as 'YEARLY' | 'MONTHLY')} options={[{ label: 'Yearly', value: 'YEARLY' }, { label: 'Monthly', value: 'MONTHLY' }]} />
              <FormInput label="Max Carry Forward" type="number" min={0} value={ltMaxCf} onChange={(e) => setLtMaxCf(e.target.value)} />
              <div className="flex flex-col justify-end gap-1.5 text-xs pb-1">
                <label className="flex items-center gap-2"><input type="checkbox" checked={ltPaid} onChange={(e) => setLtPaid(e.target.checked)} /> Paid Leave</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={ltCarryForward} onChange={(e) => setLtCarryForward(e.target.checked)} /> Allow Carry Forward</label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLtOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>{editLt ? 'Save' : 'Create'}</Button>
            </div>
          </form>
        </div>
      )}

      {decideModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDecideModal(null)} />
          <div className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">{decideModal.decision === 'APPROVED' ? 'Approve Leave Request' : 'Reject Leave Request'}</h3>
            <FormInput label="Remarks (optional)" value={decideRemarks} onChange={(e) => setDecideRemarks(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDecideModal(null)}>Cancel</Button>
              <Button variant={decideModal.decision === 'APPROVED' ? 'secondary' : 'danger'} isLoading={busy} onClick={decideReq}>Confirm</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
