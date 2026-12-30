import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CircleDot, ClipboardCheck, Clock, History, LogIn, LogOut, MapPin, Video, X } from 'lucide-react';
import { Button, Card, ConfirmModal, EmptyState, FormInput, Skeleton, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useFeatureFlag } from '@/hooks/useFeatureFlag';
import { ApiError } from '@/lib/api';
import { essApi, essMeetingsApi } from '@/lib/employeePartnerApi';
import type { AttendanceRecord, LeaveBalanceRow, MeetingRow } from '@/types';
import type { RegularizationRow } from '@/types/hr';
import { formatDate, formatDateTime } from '@/utils/format';

function formatElapsed(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function getBrowserCoords(): Promise<{ lat?: number; lng?: number }> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({});
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: 6000 },
    );
  });
}

export function EmployeeHomePage() {
  const { user, isManager, directReports } = useAuth();
  const geoGate = useFeatureFlag('geo_attendance');
  const leavesGate = useFeatureFlag('leave_management');
  const meetingsGate = useFeatureFlag('meeting_scheduler');

  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<LeaveBalanceRow[]>([]);
  const [meetings, setMeetings] = useState<MeetingRow[]>([]);
  const [myRegs, setMyRegs] = useState<RegularizationRow[]>([]);
  const [onboardingProg, setOnboardingProg] = useState<{ overall_pct: number; status: string } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [loading, setLoading] = useState(true);
  const [punchBusy, setPunchBusy] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [regOpen, setRegOpen] = useState(false);
  const [regDate, setRegDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [regIn, setRegIn] = useState('');
  const [regOut, setRegOut] = useState('');
  const [regReason, setRegReason] = useState('');
  const [regBusy, setRegBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const from = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
      const [att, hist, lv, mtg, regs, onb] = await Promise.all([
        essApi.todayAttendance().catch(() => null),
        essApi.myAttendance(from, today).catch(() => []),
        leavesGate.enabled ? essApi.myLeaveBalances().catch(() => []) : Promise.resolve([]),
        meetingsGate.enabled ? essMeetingsApi.mine().catch(() => []) : Promise.resolve([]),
        essApi.myRegularizations().catch(() => []),
        essApi.myOnboarding().catch(() => null),
      ]);
      setTodayRecord(att);
      setHistory(hist);
      setLeaves(lv);
      setMeetings(mtg);
      setMyRegs(regs);
      if (onb) {
        setOnboardingProg({ overall_pct: onb.progress.overall_percent, status: onb.employee.status });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, [leavesGate.enabled, meetingsGate.enabled]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!todayRecord?.check_in_at) {
      setElapsedSec(0);
      return;
    }
    const startMs = new Date(todayRecord.check_in_at).getTime();
    if (todayRecord.check_out_at) {
      const endMs = new Date(todayRecord.check_out_at).getTime();
      setElapsedSec(Math.max(0, Math.floor((endMs - startMs) / 1000)));
      return;
    }
    const update = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [todayRecord]);

  const handleCheckIn = async () => {
    setPunchBusy(true);
    setError(null);
    try {
      const coords = geoGate.enabled ? await getBrowserCoords() : {};
      const rec = await essApi.checkIn(coords);
      setTodayRecord(rec);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Check-in failed.');
    } finally {
      setPunchBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setPunchBusy(true);
    setError(null);
    try {
      const coords = geoGate.enabled ? await getBrowserCoords() : {};
      const rec = await essApi.checkOut(coords);
      setTodayRecord(rec);
      setConfirmOut(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Check-out failed.');
    } finally {
      setPunchBusy(false);
    }
  };

  const submitRegularization = async (e: FormEvent) => {
    e.preventDefault();
    setRegBusy(true);
    setError(null);
    try {
      await essApi.requestRegularization({
        work_date: regDate,
        requested_check_in: regIn ? new Date(regIn).toISOString() : undefined,
        requested_check_out: regOut ? new Date(regOut).toISOString() : undefined,
        reason: regReason.trim(),
      });
      setRegOpen(false);
      setRegReason('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit regularization.');
    } finally {
      setRegBusy(false);
    }
  };

  const checkedIn = Boolean(todayRecord?.check_in_at);
  const checkedOut = Boolean(todayRecord?.check_out_at);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysMeetings = meetings.filter((m) => m.status === 'SCHEDULED' && m.start_at.slice(0, 10) >= todayStr).slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">My Workspace</h1>
          <p className="text-sm text-muted mt-0.5">
            Welcome back, {user?.full_name.split(' ')[0] ?? 'there'}.
            {isManager && ` Managing ${directReports.length} direct report${directReports.length === 1 ? '' : 's'}.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isManager && <StatusBadge tone="brand">Manager · {directReports.length} reports</StatusBadge>}
          <Button size="sm" variant="outline" onClick={() => setRegOpen(true)} leftIcon={<History size={14} />}>
            Request Regularization
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {onboardingProg && (onboardingProg.status === 'ONBOARDING' || onboardingProg.overall_pct < 100) && (
        <div className="rounded-xl border border-brand-200 dark:border-brand-700/50 bg-brand-50/70 dark:bg-brand-900/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ClipboardCheck size={18} className="text-brand-600 dark:text-brand-300 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-primary dark:text-gray-100">
                {onboardingProg.status === 'ONBOARDING' ? 'Complete Your Employee Onboarding' : 'Onboarding Profile Completion'} ({onboardingProg.overall_pct}%)
              </p>
              <p className="text-[11px] text-muted">
                Review pre-filled details, upload KYC/bank documents, and acknowledge policies so HR can verify your onboarding.
              </p>
            </div>
          </div>
          <Link
            to="/employee/onboarding"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-200 hover:underline"
          >
            Continue Onboarding <ArrowRight size={13} />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-brand-500" />
                <p className="text-sm font-medium text-muted">Today's Attendance</p>
                {geoGate.enabled && (
                  <StatusBadge tone="info">
                    <MapPin size={11} /> Geo/IP
                  </StatusBadge>
                )}
                {Boolean(todayRecord?.is_late) && <StatusBadge tone="warning">Late Mark</StatusBadge>}
              </div>
              {loading ? (
                <Skeleton className="h-12 w-48 mt-3" />
              ) : (
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-baseline gap-3">
                    <span className="text-4xl font-bold tnum text-primary dark:text-gray-100 tracking-tight">
                      {formatElapsed(elapsedSec)}
                    </span>
                    {checkedIn && !checkedOut && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success-600 dark:text-success-100">
                        <CircleDot size={13} className="animate-pulseDot" /> Live Shift
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted font-mono">
                    {todayRecord?.check_in_at
                      ? `In: ${formatDateTime(todayRecord.check_in_at)}${todayRecord.check_out_at ? ` · Out: ${formatDateTime(todayRecord.check_out_at)}` : ''}`
                      : 'Not punched in yet today.'}
                  </p>
                </div>
              )}
            </div>

            <div>
              {!checkedIn ? (
                <Button variant="secondary" size="lg" isLoading={punchBusy} onClick={handleCheckIn} leftIcon={<LogIn size={18} />}>
                  Check In
                </Button>
              ) : (
                <Button variant="primary" size="lg" isLoading={punchBusy} disabled={checkedOut} onClick={() => setConfirmOut(true)} leftIcon={<LogOut size={18} />}>
                  {checkedOut ? 'Completed' : 'Check Out'}
                </Button>
              )}
            </div>
          </div>
        </Card>

        <Card title="Upcoming Meetings" subtitle="Next scheduled sessions" padded={false}>
          {todaysMeetings.length === 0 ? (
            <EmptyState title="No upcoming meetings" />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800">
              {todaysMeetings.map((m) => (
                <div key={m.id} className="px-5 py-3.5 flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200 flex items-center justify-center shrink-0">
                    <Video size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-primary dark:text-gray-100 truncate">{m.title}</p>
                    <p className="text-xs text-muted truncate">by {m.organizer_name}</p>
                    <p className="text-xs text-muted mt-1 font-mono">{formatDateTime(m.start_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Leave Balances" subtitle="Current year entitlements">
        {leaves.length === 0 ? (
          <EmptyState title="No leave balances initialized yet" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {leaves.map((l) => {
              const total = Number(l.opening_balance) + Number(l.accrued) + Number(l.carried_forward) + Number(l.adjusted);
              const used = Number(l.used);
              const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
              return (
                <div key={l.id}>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-sm font-medium">{l.leave_type} <span className="text-xs text-muted font-mono">({l.code})</span></p>
                      <p className="text-xs text-muted mt-0.5"><span className="font-mono font-semibold text-primary dark:text-gray-200">{l.available}</span> of <span className="font-mono">{total}</span> left</p>
                    </div>
                    <span className="text-xs font-mono text-muted">{pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div className={`h-full rounded-full ${pct > 80 ? 'bg-error' : pct > 50 ? 'bg-accent-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {myRegs.length > 0 && (
        <Card title="My Regularization Requests" subtitle="Recent missed-punch corrections" padded={false}>
          <div className="divide-y divide-border dark:divide-gray-800 text-xs">
            {myRegs.slice(0, 5).map((r) => (
              <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono font-semibold">{r.work_date}</span> — <span className="text-muted">{r.reason}</span>
                </div>
                <StatusBadge tone={r.status === 'APPROVED' ? 'success' : r.status === 'REJECTED' ? 'error' : 'warning'}>{r.status}</StatusBadge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card title="My Attendance History (Last 14 Days)" subtitle={`${history.length} recorded days`} padded={false}>
        {history.length === 0 ? (
          <EmptyState title="No attendance history yet" />
        ) : (
          <div className="divide-y divide-border dark:divide-gray-800 text-xs">
            {history.map((h) => (
              <div key={h.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono font-semibold">{formatDate(h.work_date)}</span>
                  <span className="text-muted font-mono ml-3">
                    {h.check_in_at ? new Date(h.check_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} →{' '}
                    {h.check_out_at ? new Date(h.check_out_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} ({h.work_minutes ?? 0}m)
                  </span>
                </div>
                <StatusBadge tone={h.status === 'PRESENT' ? 'success' : h.status === 'HALF_DAY' ? 'warning' : 'neutral'}>{h.status}</StatusBadge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmModal
        open={confirmOut}
        title="Check Out for Today?"
        message={<>Elapsed time: <span className="font-mono font-semibold">{formatElapsed(elapsedSec)}</span>. Confirm to record your check-out.</>}
        confirmLabel="Check Out"
        isLoading={punchBusy}
        onConfirm={handleCheckOut}
        onCancel={() => setConfirmOut(false)}
      />

      {regOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setRegOpen(false)} />
          <form onSubmit={submitRegularization} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold">Request Missed-Punch Regularization</h3>
              <button type="button" onClick={() => setRegOpen(false)}><X size={18} /></button>
            </div>
            <FormInput label="Work Date" type="date" required value={regDate} onChange={(e) => setRegDate(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Check-in Time" type="datetime-local" value={regIn} onChange={(e) => setRegIn(e.target.value)} />
              <FormInput label="Check-out Time" type="datetime-local" value={regOut} onChange={(e) => setRegOut(e.target.value)} />
            </div>
            <FormInput label="Reason (min 5 chars)" required minLength={5} value={regReason} onChange={(e) => setRegReason(e.target.value)} placeholder="Forgot to punch out / field visit" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRegOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={regBusy}>Submit Request</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
