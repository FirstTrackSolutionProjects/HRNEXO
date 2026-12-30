import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, Users, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, StatusBadge, type Column } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import { essApi } from '@/lib/employeePartnerApi';
import type { TeamMember } from '@/types';
import type { LeaveRequestRow, RegularizationRow, ResignationRow } from '@/types/hr';
import { formatDate } from '@/utils/format';

export function EmployeeTeamPage() {
  const { directReports } = useAuth();
  const [leaves, setLeaves] = useState<LeaveRequestRow[]>([]);
  const [regs, setRegs] = useState<RegularizationRow[]>([]);
  const [resignations, setResignations] = useState<ResignationRow[]>([]);
  const [mgrRemarksById, setMgrRemarksById] = useState<Record<number, string>>({});
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lv, rg, rsg] = await Promise.all([
        essApi.teamLeaveRequests('PENDING').then((r) => r.data).catch(() => []),
        essApi.teamRegularizations('PENDING').catch(() => []),
        essApi.teamResignations().catch(() => []),
      ]);
      setLeaves(lv);
      setRegs(rg);
      setResignations(rsg);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load team approvals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decideLeave = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    setBusyKey(`leave-${id}`);
    try {
      await essApi.decideTeamLeave(id, decision, remarks.trim() || undefined);
      setRemarks('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to decide leave.');
    } finally {
      setBusyKey(null);
    }
  };

  const decideReg = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    setBusyKey(`reg-${id}`);
    try {
      await essApi.decideTeamRegularization(id, decision, remarks.trim() || undefined);
      setRemarks('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to decide regularization.');
    } finally {
      setBusyKey(null);
    }
  };

  const submitResignRemarks = async (id: number) => {
    const text = (mgrRemarksById[id] ?? '').trim();
    if (!text) return;
    setBusyKey(`resign-${id}`);
    setError(null);
    try {
      await essApi.addManagerResignationRemarks(id, text);
      setMgrRemarksById((prev) => ({ ...prev, [id]: '' }));
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save resignation remarks.');
    } finally {
      setBusyKey(null);
    }
  };

  const teamCols: Column<TeamMember>[] = [
    { key: 'first_name', header: 'Direct Report', render: (m) => <span>{m.first_name} {m.last_name} <span className="font-mono text-xs text-muted">({m.employee_code})</span></span> },
    { key: 'designation_title', header: 'Designation', render: (m) => <span className="text-xs">{m.designation_title ?? '—'}</span> },
    { key: 'work_email', header: 'Email', render: (m) => <span className="font-mono text-xs text-muted">{m.work_email}</span> },
    { key: 'status', header: 'Status', render: (m) => <StatusBadge tone={m.status === 'ACTIVE' ? 'success' : 'warning'}>{m.status}</StatusBadge> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">My Team & Approvals</h1>
        <p className="text-sm text-muted mt-0.5">Review direct reports, pending leave requests, and attendance regularizations.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      <Card padded={false} title="Direct Reports" subtitle={`${directReports.length} team members`}>
        <DataTable columns={teamCols} rows={directReports} rowKey={(m) => String(m.id)} loading={loading} emptyState={<EmptyState icon={<Users size={20} />} title="No direct reports" />} />
      </Card>

      <div className="max-w-md">
        <FormInput label="Manager Remarks (optional, applied on next approval/rejection)" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Approved — enjoy your time off" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padded={false} title="Team Leave Approvals" subtitle={`${leaves.length} pending`}>
          {leaves.length === 0 ? (
            <EmptyState title="No pending leave requests" />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800 text-xs">
              {leaves.map((l) => (
                <div key={l.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-primary dark:text-gray-100">{l.first_name} {l.last_name} · {l.leave_type}</p>
                    <p className="font-mono text-muted">{l.from_date} → {l.to_date} ({l.days}d)</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" isLoading={busyKey === `leave-${l.id}`} onClick={() => decideLeave(l.id, 'APPROVED')}><Check size={13} className="text-success" /></Button>
                    <Button size="sm" variant="outline" isLoading={busyKey === `leave-${l.id}`} onClick={() => decideLeave(l.id, 'REJECTED')}><X size={13} className="text-error" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padded={false} title="Team Regularization Approvals" subtitle={`${regs.length} pending`}>
          {regs.length === 0 ? (
            <EmptyState title="No pending regularizations" />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800 text-xs">
              {regs.map((r) => (
                <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-primary dark:text-gray-100">{r.first_name} {r.last_name} ({r.work_date})</p>
                    <p className="text-muted">{r.reason}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" isLoading={busyKey === `reg-${r.id}`} onClick={() => decideReg(r.id, 'APPROVED')}><Check size={13} className="text-success" /></Button>
                    <Button size="sm" variant="outline" isLoading={busyKey === `reg-${r.id}`} onClick={() => decideReg(r.id, 'REJECTED')}><X size={13} className="text-error" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card padded={false} title="Direct Report Resignations" subtitle="Add handover or retention remarks for HR review">
        {resignations.length === 0 ? (
          <EmptyState title="No resignations from direct reports" />
        ) : (
          <div className="divide-y divide-border dark:divide-gray-800 text-xs">
            {resignations.map((r) => (
              <div key={r.id} className="px-5 py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-primary dark:text-gray-100">
                      {r.first_name} {r.last_name} ({r.employee_code}) · {r.reason_category}
                    </p>
                    <p className="text-muted font-mono">
                      Applied {formatDate(r.applied_on)} · LWD {formatDate(r.last_working_day)}
                      {r.notice_days_remaining != null ? ` (${r.notice_days_remaining}d left)` : ''}
                    </p>
                  </div>
                  <StatusBadge tone={r.status === 'ACCEPTED' ? 'warning' : r.status === 'PENDING' ? 'info' : 'neutral'}>
                    {r.status}
                  </StatusBadge>
                </div>
                {r.manager_remarks && <p className="text-muted">Saved manager remarks: <strong>{r.manager_remarks}</strong></p>}
                {['PENDING', 'ACCEPTED'].includes(r.status) && (
                  <div className="flex gap-2">
                    <FormInput
                      placeholder="Add manager handover / notice remarks…"
                      value={mgrRemarksById[r.id] ?? ''}
                      onChange={(e) => setMgrRemarksById((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={busyKey === `resign-${r.id}`}
                      onClick={() => submitResignRemarks(r.id)}
                    >
                      Save Remarks
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
