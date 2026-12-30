import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, StatusBadge, type Column } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { partnerPortalApi } from '@/lib/employeePartnerApi';
import type { StatutorySummaryRow } from '@/types/employee-partner';
import { formatDate, formatINR } from '@/utils/format';

export function PartnerComplianceView() {
  const [summaries, setSummaries] = useState<StatutorySummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [uploadTarget, setUploadTarget] = useState<StatutorySummaryRow | null>(null);
  const [refNo, setRefNo] = useState('');
  const [filedOn, setFiledOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSummaries(await partnerPortalApi.complianceSummaries());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load compliance summaries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const downloadCsv = async (s: StatutorySummaryRow) => {
    const blob = await partnerPortalApi.downloadComplianceCsv(s.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${s.summary_type}-${s.period_year}-${String(s.period_month).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadReceipt = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadTarget || !file) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      if (refNo.trim()) fd.append('reference_no', refNo.trim());
      if (filedOn) fd.append('filed_on', filedOn);
      if (remarks.trim()) fd.append('remarks', remarks.trim());
      fd.append('file', file);
      await partnerPortalApi.uploadComplianceReceipt(uploadTarget.id, fd);
      setUploadTarget(null);
      setRefNo(''); setRemarks(''); setFile(null);
      setInfo('Statutory filing receipt uploaded.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload receipt.');
    } finally {
      setBusy(false);
    }
  };

  const cols: Column<StatutorySummaryRow>[] = [
    { key: 'summary_type', header: 'Type', render: (s) => <StatusBadge tone="brand">{s.summary_type}</StatusBadge> },
    { key: 'period_year', header: 'Period', render: (s) => <span className="font-mono font-semibold">{s.period_year}-{String(s.period_month).padStart(2, '0')}</span> },
    { key: 'employee_count', header: 'Employees', align: 'right', render: (s) => <span className="font-mono">{s.employee_count}</span> },
    { key: 'total_wages', header: 'Total Wages', align: 'right', render: (s) => <span className="font-mono">{formatINR(s.total_wages)}</span> },
    { key: 'employee_contribution', header: 'Emp / Er / TDS', align: 'right', render: (s) => <span className="font-mono text-xs">{formatINR(s.employee_contribution)} / {formatINR(s.employer_contribution)} / {formatINR(s.tax_deducted)}</span> },
    { key: 'my_receipts', header: 'Filed Receipts', align: 'center', render: (s) => <StatusBadge tone={(s.my_receipts ?? 0) > 0 ? 'success' : 'neutral'}>{s.my_receipts ?? 0}</StatusBadge> },
    { key: 'generated_at', header: 'Published', render: (s) => <span className="font-mono text-xs text-muted">{formatDate(s.generated_at)}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" variant="outline" onClick={() => downloadCsv(s)} leftIcon={<Download size={13} />}>CSV</Button>
          <Button size="sm" variant="secondary" onClick={() => setUploadTarget(s)} leftIcon={<Upload size={13} />}>Receipt</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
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

      <Card padded={false} title="Aggregated Statutory Summaries (PF / ESI / TDS)" subtitle="Company-level aggregates only; zero per-employee salary records exposed">
        <DataTable columns={cols} rows={summaries} rowKey={(s) => String(s.id)} loading={loading} emptyState={<EmptyState icon={<FileSpreadsheet size={20} />} title="No statutory summaries published yet" />} />
      </Card>

      {uploadTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setUploadTarget(null)} />
          <form onSubmit={uploadReceipt} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold">Upload {uploadTarget.summary_type} Filing Receipt ({uploadTarget.period_year}-{uploadTarget.period_month})</h3>
              <button type="button" onClick={() => setUploadTarget(null)}><X size={18} /></button>
            </div>
            <FormInput label="Challan / Reference No." value={refNo} onChange={(e) => setRefNo(e.target.value)} className="font-mono" />
            <FormInput label="Filed Date" type="date" value={filedOn} onChange={(e) => setFiledOn(e.target.value)} />
            <FormInput label="Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            <div>
              <label className="block text-xs font-medium mb-1">Receipt PDF / Image *</label>
              <input type="file" required accept=".pdf,.png,.jpg" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" onClick={() => setUploadTarget(null)}>Cancel</Button><Button type="submit" variant="secondary" isLoading={busy}>Upload Receipt</Button></div>
          </form>
        </div>
      )}
    </div>
  );
}
