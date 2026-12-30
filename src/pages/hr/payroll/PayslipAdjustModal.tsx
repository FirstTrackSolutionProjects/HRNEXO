import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { Button, FormInput } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrPayrollApi } from '@/lib/hrApi';
import type { PayslipRow } from '@/types/hr';

interface PayslipAdjustModalProps {
  runId: number;
  payslip: PayslipRow | null;
  onClose: () => void;
  onSaved: () => void;
}

export function PayslipAdjustModal({ runId, payslip, onClose, onSaved }: PayslipAdjustModalProps) {
  const [tds, setTds] = useState(String(payslip?.tds ?? 0));
  const [pt, setPt] = useState(String(payslip?.professional_tax ?? 0));
  const [otherEarn, setOtherEarn] = useState(String(payslip?.other_earnings ?? 0));
  const [otherDed, setOtherDed] = useState(String(payslip?.other_deductions ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTds(String(payslip?.tds ?? 0));
    setPt(String(payslip?.professional_tax ?? 0));
    setOtherEarn(String(payslip?.other_earnings ?? 0));
    setOtherDed(String(payslip?.other_deductions ?? 0));
    setError(null);
  }, [payslip]);

  if (!payslip) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await hrPayrollApi.adjustPayslip(runId, payslip.id, {
        tds: Number(tds || 0),
        professional_tax: Number(pt || 0),
        other_earnings: Number(otherEarn || 0),
        other_deductions: Number(otherDed || 0),
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to adjust payslip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <form onSubmit={submit} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">Adjust Payslip</h3>
            <p className="text-xs text-muted">{payslip.first_name} {payslip.last_name} ({payslip.employee_code})</p>
          </div>
          <button type="button" onClick={onClose} className="text-muted"><X size={18} /></button>
        </div>
        {error && (
          <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-700/20 px-3 py-2 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
            <AlertCircle size={15} /> <span>{error}</span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <FormInput label="Other Earnings (Bonus)" type="number" min={0} step="0.01" value={otherEarn} onChange={(e) => setOtherEarn(e.target.value)} />
          <FormInput label="Professional Tax (PT)" type="number" min={0} step="0.01" value={pt} onChange={(e) => setPt(e.target.value)} />
          <FormInput label="TDS (Income Tax)" type="number" min={0} step="0.01" value={tds} onChange={(e) => setTds(e.target.value)} />
          <FormInput label="Other Deductions" type="number" min={0} step="0.01" value={otherDed} onChange={(e) => setOtherDed(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="secondary" isLoading={busy}>Save & Recalculate</Button>
        </div>
      </form>
    </div>
  );
}
