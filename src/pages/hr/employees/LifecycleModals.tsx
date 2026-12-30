import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Button, ConfirmModal, FormInput, FormSelect, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import { hrEmployeesApi } from '@/lib/hrApi';
import type { DepartmentRow, DesignationRow, EmployeeRow, FnfSettlementRow } from '@/types/hr';
import { formatINR } from '@/utils/format';

export type LifecycleModalKind = 'move' | 'salary' | 'exit' | 'fnf' | null;

interface LifecycleModalsProps {
  kind: LifecycleModalKind;
  employee: EmployeeRow | null;
  departments: DepartmentRow[];
  designations: DesignationRow[];
  onClose: () => void;
  onSuccess: () => void;
}

export function LifecycleModals({
  kind,
  employee,
  departments,
  designations,
  onClose,
  onSuccess,
}: LifecycleModalsProps) {
  const { role } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  // Move state
  const [moveType, setMoveType] = useState<'PROMOTION' | 'DEMOTION' | 'TRANSFER'>('PROMOTION');
  const [moveDate, setMoveDate] = useState(today);
  const [moveDesg, setMoveDesg] = useState('');
  const [moveDept, setMoveDept] = useState('');
  const [moveLocation, setMoveLocation] = useState('');
  const [moveRemarks, setMoveRemarks] = useState('');

  // Salary revision state
  const [revType, setRevType] = useState<'HIKE' | 'PROMOTION' | 'DEMOTION' | 'CORRECTION'>('HIKE');
  const [revDate, setRevDate] = useState(today);
  const [basic, setBasic] = useState('');
  const [hra, setHra] = useState('0');
  const [special, setSpecial] = useState('0');
  const [ctc, setCtc] = useState('');
  const [revReason, setRevReason] = useState('');

  // Exit state
  const [exitType, setExitType] = useState<'TERMINATION' | 'LAYOFF'>('TERMINATION');
  const [exitCategory, setExitCategory] = useState('PERFORMANCE');
  const [exitDate, setExitDate] = useState(today);
  const [exitReason, setExitReason] = useState('');
  const [severance, setSeverance] = useState('0');
  const [confirmExit, setConfirmExit] = useState(false);

  // FnF state
  const [fnf, setFnf] = useState<FnfSettlementRow | null>(null);
  const [unreturned, setUnreturned] = useState<Array<{ asset_tag: string; name: string }>>([]);
  const [fnfLwd, setFnfLwd] = useState('');
  const [bonus, setBonus] = useState('0');
  const [gratuity, setGratuity] = useState('');
  const [otherEarnFnf, setOtherEarnFnf] = useState('0');
  const [advRec, setAdvRec] = useState('0');
  const [taxDed, setTaxDed] = useState('0');
  const [otherDedFnf, setOtherDedFnf] = useState('0');
  const [fnfRemarks, setFnfRemarks] = useState('');
  const [fnfPaidOn, setFnfPaidOn] = useState(today);

  useEffect(() => {
    setError(null);
    setConfirmExit(false);
    if (kind === 'fnf' && employee) {
      hrEmployeesApi.getFnf(employee.id).then(setFnf).catch(() => setFnf(null));
    }
  }, [kind, employee]);

  if (!kind || !employee) return null;

  const submitMove = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await hrEmployeesApi.move(employee.id, {
        type: moveType,
        effective_date: moveDate,
        designation_id: moveDesg ? Number(moveDesg) : undefined,
        department_id: moveDept ? Number(moveDept) : undefined,
        work_location: moveLocation.trim() || undefined,
        remarks: moveRemarks.trim() || undefined,
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to move employee.');
    } finally {
      setBusy(false);
    }
  };

  const submitRevision = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await hrEmployeesApi.salaryRevision(employee.id, {
        effective_from: revDate,
        basic_salary: Number(basic),
        hra: Number(hra || 0),
        special_allowance: Number(special || 0),
        ctc_annual: Number(ctc),
        revision_type: revType,
        reason: revReason.trim() || undefined,
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to propose salary revision.');
    } finally {
      setBusy(false);
    }
  };

  const submitExit = async () => {
    setBusy(true);
    setError(null);
    try {
      await hrEmployeesApi.proposeExit(employee.id, {
        exit_type: exitType,
        reason_category: exitCategory,
        effective_date: exitDate,
        reason: exitReason.trim() || undefined,
        severance_amount: Number(severance || 0),
      });
      setConfirmExit(false);
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to propose exit.');
    } finally {
      setBusy(false);
    }
  };

  const calcFnf = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await hrEmployeesApi.calculateFnf(employee.id, {
        last_working_day: fnfLwd || undefined,
        bonus_amount: Number(bonus || 0),
        gratuity_amount: gratuity !== '' ? Number(gratuity) : undefined,
        other_earnings: Number(otherEarnFnf || 0),
        advance_recovery_amount: Number(advRec || 0),
        tax_deduction: Number(taxDed || 0),
        other_deductions: Number(otherDedFnf || 0),
        remarks: fnfRemarks.trim() || undefined,
      });
      setFnf(res.settlement);
      setUnreturned(res.unreturned_assets ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to calculate FnF.');
    } finally {
      setBusy(false);
    }
  };

  const advanceFnf = async (action: 'submit' | 'approve' | 'paid') => {
    setBusy(true);
    setError(null);
    try {
      if (action === 'submit') await hrEmployeesApi.submitFnf(employee.id);
      if (action === 'approve') await hrEmployeesApi.approveFnf(employee.id);
      if (action === 'paid') await hrEmployeesApi.markFnfPaid(employee.id, fnfPaidOn || undefined);
      setFnf(await hrEmployeesApi.getFnf(employee.id));
      onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'FnF action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              {kind === 'move' && 'Promote / Demote / Transfer'}
              {kind === 'salary' && 'Propose Salary Revision'}
              {kind === 'exit' && 'Propose Termination / Layoff'}
              {kind === 'fnf' && 'Full & Final (FnF) Settlement'}
            </h3>
            <p className="text-xs text-muted">{employee.first_name} {employee.last_name} ({employee.employee_code})</p>
          </div>
          <button type="button" onClick={onClose} className="text-muted"><X size={18} /></button>
        </div>

        {error && (
          <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-700/20 px-3 py-2 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
            <AlertCircle size={15} /> <span>{error}</span>
          </div>
        )}

        {kind === 'move' && (
          <form onSubmit={submitMove} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Movement Type" value={moveType} onChange={(e) => setMoveType(e.target.value as typeof moveType)} options={[
                { label: 'Promotion', value: 'PROMOTION' },
                { label: 'Demotion', value: 'DEMOTION' },
                { label: 'Transfer', value: 'TRANSFER' },
              ]} />
              <FormInput label="Effective Date" type="date" required value={moveDate} onChange={(e) => setMoveDate(e.target.value)} />
              <FormSelect label="New Designation" placeholder="Keep current" value={moveDesg} onChange={(e) => setMoveDesg(e.target.value)} options={designations.map((g) => ({ label: g.title, value: String(g.id) }))} />
              <FormSelect label="New Department" placeholder="Keep current" value={moveDept} onChange={(e) => setMoveDept(e.target.value)} options={departments.map((d) => ({ label: d.name, value: String(d.id) }))} />
            </div>
            <FormInput label="Work Location" value={moveLocation} onChange={(e) => setMoveLocation(e.target.value)} placeholder="Optional new location" />
            <FormInput label="Remarks" value={moveRemarks} onChange={(e) => setMoveRemarks(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>Apply Movement</Button>
            </div>
          </form>
        )}

        {kind === 'salary' && (
          <form onSubmit={submitRevision} className="space-y-3">
            <p className="text-xs text-muted">Routes to Company Admin for approval before updating active compensation.</p>
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Revision Type" value={revType} onChange={(e) => setRevType(e.target.value as typeof revType)} options={[
                { label: 'Annual Hike', value: 'HIKE' },
                { label: 'Promotion', value: 'PROMOTION' },
                { label: 'Demotion', value: 'DEMOTION' },
                { label: 'Correction', value: 'CORRECTION' },
              ]} />
              <FormInput label="Effective From" type="date" required value={revDate} onChange={(e) => setRevDate(e.target.value)} />
              <FormInput label="Monthly Basic" type="number" required min={0} value={basic} onChange={(e) => setBasic(e.target.value)} />
              <FormInput label="Monthly HRA" type="number" min={0} value={hra} onChange={(e) => setHra(e.target.value)} />
              <FormInput label="Special Allowance / mo" type="number" min={0} value={special} onChange={(e) => setSpecial(e.target.value)} />
              <FormInput label="Annual CTC" type="number" required min={1} value={ctc} onChange={(e) => setCtc(e.target.value)} />
            </div>
            <FormInput label="Reason" value={revReason} onChange={(e) => setRevReason(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" isLoading={busy}>Submit for Admin Approval</Button>
            </div>
          </form>
        )}

        {kind === 'exit' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Exit Type" value={exitType} onChange={(e) => setExitType(e.target.value as typeof exitType)} options={[
                { label: 'Termination', value: 'TERMINATION' },
                { label: 'Layoff', value: 'LAYOFF' },
              ]} />
              <FormSelect label="Category" value={exitCategory} onChange={(e) => setExitCategory(e.target.value)} options={[
                { label: 'Performance', value: 'PERFORMANCE' },
                { label: 'Misconduct', value: 'MISCONDUCT' },
                { label: 'Restructuring', value: 'RESTRUCTURING' },
                { label: 'Absconding', value: 'ABSCONDING' },
                { label: 'Other', value: 'OTHER' },
              ]} />
              <FormInput label="Effective Date" type="date" required value={exitDate} onChange={(e) => setExitDate(e.target.value)} />
              <FormInput label="Severance Amount" type="number" min={0} value={severance} onChange={(e) => setSeverance(e.target.value)} />
            </div>
            <FormInput label="Reason / Notes" value={exitReason} onChange={(e) => setExitReason(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button variant="danger" onClick={() => setConfirmExit(true)}>Propose Exit</Button>
            </div>
            <ConfirmModal
              open={confirmExit}
              title={`Confirm ${exitType} Proposal`}
              tone="danger"
              confirmLabel="Submit Proposal"
              isLoading={busy}
              onConfirm={submitExit}
              onCancel={() => setConfirmExit(false)}
              message="Submitting routes to Company Admin. Once approved, login access and refresh tokens are immediately revoked."
            />
          </div>
        )}

        {kind === 'fnf' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Last Working Day (override)" type="date" value={fnfLwd} onChange={(e) => setFnfLwd(e.target.value)} />
              <FormInput label="Bonus (INR)" type="number" min={0} value={bonus} onChange={(e) => setBonus(e.target.value)} />
              <FormInput label="Gratuity (blank=auto)" type="number" min={0} value={gratuity} onChange={(e) => setGratuity(e.target.value)} />
              <FormInput label="Other Earnings (INR)" type="number" min={0} value={otherEarnFnf} onChange={(e) => setOtherEarnFnf(e.target.value)} />
              <FormInput label="Advance Recovery (INR)" type="number" min={0} value={advRec} onChange={(e) => setAdvRec(e.target.value)} />
              <FormInput label="Tax Deduction (INR)" type="number" min={0} value={taxDed} onChange={(e) => setTaxDed(e.target.value)} />
              <FormInput label="Other Deductions (INR)" type="number" min={0} value={otherDedFnf} onChange={(e) => setOtherDedFnf(e.target.value)} />
              <FormInput label="Remarks" value={fnfRemarks} onChange={(e) => setFnfRemarks(e.target.value)} />
            </div>

            {role === 'HR' && (!fnf || fnf.status === 'DRAFT') && (
              <Button variant="secondary" className="w-full" isLoading={busy} onClick={calcFnf}>
                {fnf ? 'Recalculate FnF' : 'Calculate FnF Settlement'}
              </Button>
            )}

            {unreturned.length > 0 && (
              <div className="rounded-lg border border-warning-100 bg-warning-50 dark:bg-warning-700/20 p-3 text-xs text-warning-700 dark:text-warning-100">
                Unreturned assets: {unreturned.map((a) => `${a.asset_tag} (${a.name})`).join(', ')}
              </div>
            )}

            {fnf && (
              <div className="rounded-xl border border-border dark:border-gray-800 divide-y divide-border dark:divide-gray-800 text-xs">
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-muted">Status</span>
                  <StatusBadge tone={fnf.status === 'PAID' ? 'success' : fnf.status === 'APPROVED' ? 'brand' : 'warning'}>{fnf.status}</StatusBadge>
                </div>
                <div className="px-4 py-2 flex justify-between"><span>Pending Salary ({fnf.pending_salary_days}d)</span><span className="font-mono">{formatINR(fnf.pending_salary_amount)}</span></div>
                <div className="px-4 py-2 flex justify-between"><span>Leave Encashment ({fnf.leave_encashment_days}d)</span><span className="font-mono">{formatINR(fnf.leave_encashment_amount)}</span></div>
                <div className="px-4 py-2 flex justify-between"><span>Gratuity & Bonus</span><span className="font-mono">{formatINR(Number(fnf.gratuity_amount) + Number(fnf.bonus_amount))}</span></div>
                <div className="px-4 py-2 flex justify-between text-error"><span>Notice Recovery</span><span className="font-mono">-{formatINR(fnf.notice_recovery_amount)}</span></div>
                <div className="px-4 py-2 flex justify-between text-error"><span>Asset Recovery & Tax</span><span className="font-mono">-{formatINR(Number(fnf.asset_recovery_amount) + Number(fnf.tax_deduction))}</span></div>
                <div className="px-4 py-3 flex justify-between font-semibold text-sm bg-gray-50/70 dark:bg-gray-950/40">
                  <span>Net Payable</span>
                  <span className="font-mono">{formatINR(fnf.net_payable)}</span>
                </div>
              </div>
            )}

            {fnf && (
              <div className="flex flex-wrap justify-end gap-2">
                {role === 'HR' && fnf.status === 'DRAFT' && (
                  <Button isLoading={busy} onClick={() => advanceFnf('submit')}>Submit for Admin Approval</Button>
                )}
                {role === 'COMPANY_ADMIN' && fnf.status === 'PENDING_APPROVAL' && (
                  <Button variant="secondary" isLoading={busy} onClick={() => advanceFnf('approve')} leftIcon={<CheckCircle2 size={14} />}>Approve FnF</Button>
                )}
                {role === 'HR' && fnf.status === 'APPROVED' && (
                  <div className="flex items-end gap-2">
                    <FormInput label="Paid On" type="date" value={fnfPaidOn} onChange={(e) => setFnfPaidOn(e.target.value)} />
                    <Button variant="secondary" isLoading={busy} onClick={() => advanceFnf('paid')}>Mark FnF Paid</Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
