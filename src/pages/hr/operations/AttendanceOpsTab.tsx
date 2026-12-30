import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, MapPin, Plus, Save, Shield, Trash2, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, StatusBadge, type Column } from '@/components/ui';
import { useFeatureFlag } from '@/hooks/useFeatureFlag';
import { ApiError } from '@/lib/api';
import { hrAttendanceApi, hrEmployeesApi } from '@/lib/hrApi';
import type { AttendanceRecord } from '@/types';
import type { AllowedIpRow, AttendancePolicyRow, AttendanceSummaryRow, EmployeeRow, OfficeLocationRow, RegularizationRow } from '@/types/hr';
import { formatDate } from '@/utils/format';

interface AttendanceOpsTabProps {
  canWrite: boolean;
  onError: (msg: string | null) => void;
}

export function AttendanceOpsTab({ canWrite, onError }: AttendanceOpsTabProps) {
  const geoGate = useFeatureFlag('geo_attendance');
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [recTotal, setRecTotal] = useState(0);
  const [recPage, setRecPage] = useState(1);
  const [recFrom, setRecFrom] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10));
  const [recTo, setRecTo] = useState(() => now.toISOString().slice(0, 10));
  const [recEmpId, setRecEmpId] = useState('');
  const [recStatus, setRecStatus] = useState('');

  const [summary, setSummary] = useState<AttendanceSummaryRow[]>([]);
  const [regs, setRegs] = useState<RegularizationRow[]>([]);
  const [regStatus, setRegStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [regModal, setRegModal] = useState<{ id: number; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [regRemarks, setRegRemarks] = useState('');
  const [policy, setPolicy] = useState<Partial<AttendancePolicyRow>>({});
  const [locations, setLocations] = useState<OfficeLocationRow[]>([]);
  const [ips, setIps] = useState<AllowedIpRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [mEmpId, setMEmpId] = useState('');
  const [mDate, setMDate] = useState(() => now.toISOString().slice(0, 10));
  const [mStatus, setMStatus] = useState('PRESENT');

  const [locName, setLocName] = useState('');
  const [locLat, setLocLat] = useState('');
  const [locLng, setLocLng] = useState('');
  const [locRadius, setLocRadius] = useState('200');
  const [cidr, setCidr] = useState('');
  const [ipLabel, setIpLabel] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, recRes, regList, pol, empRes, locs, ipList] = await Promise.all([
        hrAttendanceApi.summary(year, month),
        hrAttendanceApi.records({
          from: recFrom,
          to: recTo,
          employee_id: recEmpId ? Number(recEmpId) : undefined,
          status: recStatus || undefined,
          page: recPage,
          limit: 15,
        }),
        hrAttendanceApi.regularizations(regStatus),
        hrAttendanceApi.policy(),
        hrEmployeesApi.list({ page: 1, limit: 100 }),
        geoGate.enabled ? hrAttendanceApi.locations().catch(() => []) : Promise.resolve([]),
        geoGate.enabled ? hrAttendanceApi.allowedIps().catch(() => []) : Promise.resolve([]),
      ]);
      setSummary(sum);
      setRecords(recRes.data);
      setRecTotal(recRes.meta.total);
      setRegs(regList);
      setPolicy(pol ?? {});
      setEmployees(empRes.data);
      if (!mEmpId && empRes.data[0]) setMEmpId(String(empRes.data[0].id));
      setLocations(locs);
      setIps(ipList);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to load attendance operations.');
    } finally {
      setLoading(false);
    }
  }, [year, month, recFrom, recTo, recEmpId, recStatus, recPage, regStatus, geoGate.enabled, mEmpId, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const savePolicy = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onError(null);
    try {
      await hrAttendanceApi.updatePolicy({
        shift_start: policy.shift_start,
        shift_end: policy.shift_end,
        grace_minutes: Number(policy.grace_minutes ?? 15),
        half_day_min_minutes: Number(policy.half_day_min_minutes ?? 240),
        full_day_min_minutes: Number(policy.full_day_min_minutes ?? 480),
        weekly_off_days: policy.weekly_off_days,
        ip_restriction_enabled: Boolean(policy.ip_restriction_enabled),
        geo_restriction_enabled: Boolean(policy.geo_restriction_enabled),
      });
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to update policy.');
    } finally {
      setBusy(false);
    }
  };

  const decideReg = async () => {
    if (!regModal) return;
    setBusy(true);
    try {
      await hrAttendanceApi.decideRegularization(regModal.id, {
        decision: regModal.decision,
        remarks: regRemarks.trim() || undefined,
      });
      setRegModal(null);
      setRegRemarks('');
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to decide regularization.');
    } finally {
      setBusy(false);
    }
  };

  const submitManual = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await hrAttendanceApi.manualEntry({ employee_id: Number(mEmpId), work_date: mDate, status: mStatus });
      setManualOpen(false);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Manual entry failed.');
    } finally {
      setBusy(false);
    }
  };

  const addLocation = async (e: FormEvent) => {
    e.preventDefault();
    await hrAttendanceApi.addLocation({ name: locName, latitude: Number(locLat), longitude: Number(locLng), radius_meters: Number(locRadius) });
    setLocName(''); setLocLat(''); setLocLng('');
    await load();
  };

  const addIp = async (e: FormEvent) => {
    e.preventDefault();
    await hrAttendanceApi.addAllowedIp({ cidr: cidr.trim(), label: ipLabel.trim() || undefined });
    setCidr(''); setIpLabel('');
    await load();
  };

  const recCols: Column<AttendanceRecord>[] = [
    { key: 'work_date', header: 'Date', render: (r) => <span className="font-mono text-xs">{formatDate(r.work_date)}</span> },
    {
      key: 'employee_id',
      header: 'Employee',
      render: (r) => (
        <span>
          {r.first_name ?? ''} {r.last_name ?? ''}{' '}
          {r.employee_code && <span className="font-mono text-xs text-muted">({r.employee_code})</span>}
        </span>
      ),
    },
    {
      key: 'check_in_at',
      header: 'Check-In / Out',
      render: (r) => (
        <span className="font-mono text-xs text-muted">
          {r.check_in_at ? new Date(r.check_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} →{' '}
          {r.check_out_at ? new Date(r.check_out_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} ({r.work_minutes ?? 0}m)
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge tone={r.status === 'PRESENT' ? 'success' : r.status === 'HALF_DAY' ? 'warning' : 'neutral'}>
          {r.status}
        </StatusBadge>
      ),
    },
    { key: 'source', header: 'Source', render: (r) => <span className="font-mono text-xs text-muted">{r.source ?? '—'}</span> },
  ];

  const sumCols: Column<AttendanceSummaryRow>[] = [
    { key: 'first_name', header: 'Employee', render: (s) => <span>{s.first_name} {s.last_name} <span className="font-mono text-xs text-muted">({s.employee_code})</span></span> },
    { key: 'present', header: 'Present', align: 'right', render: (s) => <span className="font-mono">{s.present}</span> },
    { key: 'half_days', header: 'Half', align: 'right', render: (s) => <span className="font-mono">{s.half_days}</span> },
    { key: 'absent', header: 'Absent', align: 'right', render: (s) => <span className="font-mono">{s.absent}</span> },
    { key: 'on_leave', header: 'Leave', align: 'right', render: (s) => <span className="font-mono">{s.on_leave}</span> },
    { key: 'late_marks', header: 'Late', align: 'right', render: (s) => <span className="font-mono">{s.late_marks}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6">
        <Card
          padded={false}
          title="Monthly Attendance Summary"
          action={
            <div className="flex items-center gap-2">
              <input type="number" className="w-20 h-9 px-2 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono" value={year} onChange={(e) => setYear(Number(e.target.value))} />
              <input type="number" min={1} max={12} className="w-16 h-9 px-2 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono" value={month} onChange={(e) => setMonth(Number(e.target.value))} />
              {canWrite && <Button size="sm" variant="outline" onClick={() => setManualOpen(true)} leftIcon={<Plus size={13} />}>Manual</Button>}
            </div>
          }
        >
          <DataTable columns={sumCols} rows={summary} rowKey={(s) => String(s.employee_id)} loading={loading} emptyState={<EmptyState title="No active employees" />} />
        </Card>

        <Card
          padded={false}
          title="Regularizations"
          subtitle={`${regs.length} ${regStatus.toLowerCase()}`}
          action={
            <div className="w-36">
              <FormSelect
                value={regStatus}
                onChange={(e) => setRegStatus(e.target.value as 'PENDING' | 'APPROVED' | 'REJECTED')}
                options={[
                  { label: 'PENDING', value: 'PENDING' },
                  { label: 'APPROVED', value: 'APPROVED' },
                  { label: 'REJECTED', value: 'REJECTED' },
                ]}
              />
            </div>
          }
        >
          {regs.length === 0 ? (
            <EmptyState title={`No ${regStatus.toLowerCase()} regularizations`} />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800 max-h-96 overflow-y-auto">
              {regs.map((r) => (
                <div key={r.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-medium text-primary dark:text-gray-100">{r.first_name} {r.last_name} <span className="font-mono text-muted">({r.work_date})</span></p>
                      {r.hr_acting_manager && (
                        <StatusBadge tone="info">HR Acting Manager</StatusBadge>
                      )}
                    </div>
                    <p className="text-muted mt-0.5">{r.reason}</p>
                  </div>
                  {canWrite && r.status === 'PENDING' && (
                    <div className="flex gap-1 shrink-0">
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => { setRegRemarks(''); setRegModal({ id: r.id, decision: 'APPROVED' }); }}><Check size={13} className="text-success" /></Button>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => { setRegRemarks(''); setRegModal({ id: r.id, decision: 'REJECTED' }); }}><X size={13} className="text-error" /></Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card
        padded={false}
        title="Daily Attendance Supervision Log"
        subtitle={`${recTotal} records in range`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" className="h-8 px-2 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono" value={recFrom} onChange={(e) => { setRecPage(1); setRecFrom(e.target.value); }} />
            <input type="date" className="h-8 px-2 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 text-xs font-mono" value={recTo} onChange={(e) => { setRecPage(1); setRecTo(e.target.value); }} />
            <div className="w-40">
              <FormSelect
                value={recEmpId}
                onChange={(e) => { setRecPage(1); setRecEmpId(e.target.value); }}
                options={[{ label: 'All employees', value: '' }, ...employees.map((emp) => ({ label: `${emp.first_name} ${emp.last_name}`, value: String(emp.id) }))]}
              />
            </div>
            <div className="w-32">
              <FormSelect
                value={recStatus}
                onChange={(e) => { setRecPage(1); setRecStatus(e.target.value); }}
                options={[
                  { label: 'All statuses', value: '' },
                  { label: 'PRESENT', value: 'PRESENT' },
                  { label: 'HALF_DAY', value: 'HALF_DAY' },
                  { label: 'ABSENT', value: 'ABSENT' },
                  { label: 'ON_LEAVE', value: 'ON_LEAVE' },
                ]}
              />
            </div>
          </div>
        }
      >
        <DataTable
          columns={recCols}
          rows={records}
          rowKey={(r) => String(r.id)}
          loading={loading}
          pagination={{ page: recPage, limit: 15, total: recTotal, onPageChange: setRecPage }}
          emptyState={<EmptyState title="No attendance logs in this range" />}
        />
      </Card>

      <Card title="Attendance Policy & Geo/IP Fencing" subtitle="Controls shift timing, weekly offs, and location enforcement">
        <form onSubmit={savePolicy} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            <FormInput label="Shift Start" value={policy.shift_start ?? '09:30'} onChange={(e) => setPolicy({ ...policy, shift_start: e.target.value })} className="font-mono" />
            <FormInput label="Shift End" value={policy.shift_end ?? '18:30'} onChange={(e) => setPolicy({ ...policy, shift_end: e.target.value })} className="font-mono" />
            <FormInput label="Grace (mins)" type="number" value={String(policy.grace_minutes ?? 15)} onChange={(e) => setPolicy({ ...policy, grace_minutes: Number(e.target.value) })} />
            <FormInput label="Half-Day Min" type="number" value={String(policy.half_day_min_minutes ?? 240)} onChange={(e) => setPolicy({ ...policy, half_day_min_minutes: Number(e.target.value) })} />
            <FormInput label="Full-Day Min" type="number" value={String(policy.full_day_min_minutes ?? 480)} onChange={(e) => setPolicy({ ...policy, full_day_min_minutes: Number(e.target.value) })} />
            <FormInput label="Weekly Offs" value={policy.weekly_off_days ?? 'SAT,SUN'} onChange={(e) => setPolicy({ ...policy, weekly_off_days: e.target.value.toUpperCase() })} className="font-mono" />
          </div>
          {geoGate.enabled && (
            <div className="flex flex-wrap gap-6 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policy.geo_restriction_enabled)} onChange={(e) => setPolicy({ ...policy, geo_restriction_enabled: e.target.checked ? 1 : 0 })} /> Enforce Office Geofence</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policy.ip_restriction_enabled)} onChange={(e) => setPolicy({ ...policy, ip_restriction_enabled: e.target.checked ? 1 : 0 })} /> Enforce Allowed Office IPs</label>
            </div>
          )}
          {canWrite && (
            <div className="flex justify-end">
              <Button type="submit" variant="secondary" size="sm" isLoading={busy} leftIcon={<Save size={14} />}>Save Policy</Button>
            </div>
          )}
        </form>
      </Card>

      {geoGate.enabled && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Office Geofence Locations" action={<MapPin size={15} className="text-muted" />}>
            <div className="space-y-3">
              {locations.map((l) => (
                <div key={l.id} className="flex items-center justify-between text-xs border border-border dark:border-gray-800 rounded-lg px-3 py-2">
                  <span><strong>{l.name}</strong> · <span className="font-mono">{l.latitude}, {l.longitude} ({l.radius_meters}m)</span></span>
                  {canWrite && <button type="button" onClick={() => hrAttendanceApi.deleteLocation(l.id).then(load)} className="text-error"><Trash2 size={13} /></button>}
                </div>
              ))}
              {canWrite && (
                <form onSubmit={addLocation} className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                  <FormInput placeholder="HQ Name" required value={locName} onChange={(e) => setLocName(e.target.value)} />
                  <FormInput placeholder="Lat" type="number" step="any" required value={locLat} onChange={(e) => setLocLat(e.target.value)} />
                  <FormInput placeholder="Lng" type="number" step="any" required value={locLng} onChange={(e) => setLocLng(e.target.value)} />
                  <div className="flex gap-1">
                    <FormInput placeholder="Radius" type="number" value={locRadius} onChange={(e) => setLocRadius(e.target.value)} />
                    <Button type="submit" size="sm" variant="secondary"><Plus size={14} /></Button>
                  </div>
                </form>
              )}
            </div>
          </Card>

          <Card title="Allowed Office IPs / CIDRs" action={<Shield size={15} className="text-muted" />}>
            <div className="space-y-3">
              {ips.map((i) => (
                <div key={i.id} className="flex items-center justify-between text-xs border border-border dark:border-gray-800 rounded-lg px-3 py-2">
                  <span><span className="font-mono font-semibold">{i.cidr}</span> {i.label ? `· ${i.label}` : ''}</span>
                  {canWrite && <button type="button" onClick={() => hrAttendanceApi.deleteAllowedIp(i.id).then(load)} className="text-error"><Trash2 size={13} /></button>}
                </div>
              ))}
              {canWrite && (
                <form onSubmit={addIp} className="flex gap-2 pt-2">
                  <FormInput placeholder="203.0.113.0/24" required value={cidr} onChange={(e) => setCidr(e.target.value)} className="font-mono" />
                  <FormInput placeholder="Label" value={ipLabel} onChange={(e) => setIpLabel(e.target.value)} />
                  <Button type="submit" size="sm" variant="secondary"><Plus size={14} /></Button>
                </form>
              )}
            </div>
          </Card>
        </div>
      )}

      {manualOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setManualOpen(false)} />
          <form onSubmit={submitManual} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">Manual Attendance Entry</h3>
            <FormSelect label="Employee" required value={mEmpId} onChange={(e) => setMEmpId(e.target.value)} options={employees.map((e) => ({ label: `${e.first_name} ${e.last_name}`, value: String(e.id) }))} />
            <FormInput label="Date" type="date" required value={mDate} onChange={(e) => setMDate(e.target.value)} />
            <FormSelect label="Status" value={mStatus} onChange={(e) => setMStatus(e.target.value)} options={[
              { label: 'PRESENT', value: 'PRESENT' }, { label: 'HALF_DAY', value: 'HALF_DAY' }, { label: 'ABSENT', value: 'ABSENT' }, { label: 'ON_LEAVE', value: 'ON_LEAVE' },
            ]} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setManualOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>Save Entry</Button>
            </div>
          </form>
        </div>
      )}
      {regModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setRegModal(null)} />
          <div className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">{regModal.decision === 'APPROVED' ? 'Approve Regularization' : 'Reject Regularization'}</h3>
            <FormInput label="Remarks (optional)" value={regRemarks} onChange={(e) => setRegRemarks(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRegModal(null)}>Cancel</Button>
              <Button variant={regModal.decision === 'APPROVED' ? 'secondary' : 'danger'} isLoading={busy} onClick={decideReg}>Confirm</Button>
            </div>
          </div>
        </div>
      )}
      <StatusBadge tone="neutral" className="hidden">sync</StatusBadge>
    </div>
  );
}
