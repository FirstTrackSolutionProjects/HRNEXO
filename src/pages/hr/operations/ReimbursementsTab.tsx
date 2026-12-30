import { useCallback, useEffect, useState } from 'react';
import { Check, Download, Receipt, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, StatusBadge, type Column } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrReimbursementsApi } from '@/lib/hrApi';
import type { ReimbursementRow } from '@/types/hr';
import { formatDate, formatINR } from '@/utils/format';

interface ReimbursementsTabProps {
  canWrite: boolean;
  onError: (msg: string | null) => void;
}

export function ReimbursementsTab({ canWrite, onError }: ReimbursementsTabProps) {
  const [rows, setRows] = useState<ReimbursementRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [decideTarget, setDecideTarget] = useState<{ id: number; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [decideRemarks, setDecideRemarks] = useState('');
  const [payTargetId, setPayTargetId] = useState<number | null>(null);
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrReimbursementsApi.list({ page, limit: 15, status: status || undefined });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to load reimbursements.');
    } finally {
      setLoading(false);
    }
  }, [page, status, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async () => {
    if (!decideTarget) return;
    setBusyId(decideTarget.id);
    try {
      await hrReimbursementsApi.decide(decideTarget.id, {
        decision: decideTarget.decision,
        remarks: decideRemarks.trim() || undefined,
      });
      setDecideTarget(null);
      setDecideRemarks('');
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Failed to decide claim.');
    } finally {
      setBusyId(null);
    }
  };

  const markPaid = async () => {
    if (!payTargetId) return;
    setBusyId(payTargetId);
    try {
      await hrReimbursementsApi.markPaid(payTargetId, {
        paid_on: paidOn || undefined,
        payment_reference: payRef.trim() || undefined,
      });
      setPayTargetId(null);
      setPayRef('');
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Failed to mark paid.');
    } finally {
      setBusyId(null);
    }
  };

  const downloadReceipt = async (id: number) => {
    const blob = await hrReimbursementsApi.downloadReceipt(id);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  const cols: Column<ReimbursementRow>[] = [
    {
      key: 'title',
      header: 'Claim',
      render: (r) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{r.title}</p>
          <p className="text-xs text-muted">{r.first_name} {r.last_name} ({r.employee_code}) · {r.category}</p>
        </div>
      ),
    },
    { key: 'expense_date', header: 'Date', render: (r) => <span className="font-mono text-xs text-muted">{formatDate(r.expense_date)}</span> },
    { key: 'amount', header: 'Amount', align: 'right', render: (r) => <span className="font-mono font-medium">{formatINR(r.amount)}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge tone={r.status === 'PAID' ? 'success' : r.status === 'APPROVED' ? 'brand' : r.status === 'REJECTED' ? 'error' : 'warning'}>{r.status}</StatusBadge>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-1">
          {r.receipt_path && <Button size="sm" variant="ghost" onClick={() => downloadReceipt(r.id)} title="View receipt"><Download size={13} /></Button>}
          {canWrite && r.status === 'PENDING' && (
            <>
              <Button size="sm" variant="outline" isLoading={busyId === r.id} onClick={() => { setDecideRemarks(''); setDecideTarget({ id: r.id, decision: 'APPROVED' }); }}><Check size={13} className="text-success" /></Button>
              <Button size="sm" variant="outline" isLoading={busyId === r.id} onClick={() => { setDecideRemarks(''); setDecideTarget({ id: r.id, decision: 'REJECTED' }); }}><X size={13} className="text-error" /></Button>
            </>
          )}
          {canWrite && r.status === 'APPROVED' && (
            <Button size="sm" variant="secondary" isLoading={busyId === r.id} onClick={() => { setPayRef(''); setPayTargetId(r.id); }}>Mark Paid</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card
      padded={false}
      title="Reimbursements Queue"
      subtitle="Approved claims are absorbed automatically by Payroll unless marked paid out-of-band"
      action={
        <div className="w-40">
          <FormSelect
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            options={[
              { label: 'All statuses', value: '' },
              { label: 'PENDING', value: 'PENDING' },
              { label: 'APPROVED', value: 'APPROVED' },
              { label: 'PAID', value: 'PAID' },
              { label: 'REJECTED', value: 'REJECTED' },
            ]}
          />
        </div>
      }
    >
      <DataTable
        columns={cols}
        rows={rows}
        rowKey={(r) => String(r.id)}
        loading={loading}
        pagination={{ page, limit: 15, total, onPageChange: setPage }}
        emptyState={<EmptyState icon={<Receipt size={20} />} title="No reimbursement claims" />}
      />

      {decideTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDecideTarget(null)} />
          <div className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">{decideTarget.decision === 'APPROVED' ? 'Approve Claim' : 'Reject Claim'}</h3>
            <FormInput label="Remarks (optional)" value={decideRemarks} onChange={(e) => setDecideRemarks(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDecideTarget(null)}>Cancel</Button>
              <Button variant={decideTarget.decision === 'APPROVED' ? 'secondary' : 'danger'} isLoading={busyId === decideTarget.id} onClick={decide}>Confirm</Button>
            </div>
          </div>
        </div>
      )}

      {payTargetId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPayTargetId(null)} />
          <div className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">Mark Reimbursement Paid</h3>
            <FormInput label="Paid On Date" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
            <FormInput label="Payment Reference (UTR/NEFT)" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Optional reference" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPayTargetId(null)}>Cancel</Button>
              <Button variant="secondary" isLoading={busyId === payTargetId} onClick={markPaid}>Mark Paid</Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
