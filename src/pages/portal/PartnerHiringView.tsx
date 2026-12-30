import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Briefcase, CheckCircle2, Plus, Receipt, Send, Upload, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, SlideOverDrawer, StatCard, StatusBadge, type Column } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { partnerPortalApi } from '@/lib/employeePartnerApi';
import type { PartnerCandidateRow, PartnerJobRow } from '@/types';
import type { PortalCandidateDetail, PortalInvoiceRow } from '@/types/employee-partner';
import { formatDate, formatDateTime, formatINR } from '@/utils/format';

export function PartnerHiringView() {
  const [jobs, setJobs] = useState<PartnerJobRow[]>([]);
  const [candidates, setCandidates] = useState<PartnerCandidateRow[]>([]);
  const [invoices, setInvoices] = useState<PortalInvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [uploadJob, setUploadJob] = useState<PartnerJobRow | null>(null);
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cExp, setCExp] = useState('');
  const [cResume, setCResume] = useState<File | null>(null);

  const [candDetail, setCandDetail] = useState<PortalCandidateDetail | null>(null);

  const [invOpen, setInvOpen] = useState(false);
  const [invNo, setInvNo] = useState('');
  const [invDate, setInvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [invAmt, setInvAmt] = useState('');
  const [invTax, setInvTax] = useState('0');
  const [invJobId, setInvJobId] = useState('');
  const [invFile, setInvFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [j, c, i] = await Promise.all([
        partnerPortalApi.jobs() as Promise<PartnerJobRow[]>,
        partnerPortalApi.candidates() as Promise<PartnerCandidateRow[]>,
        partnerPortalApi.invoices(),
      ]);
      setJobs(j);
      setCandidates(c);
      setInvoices(i);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load hiring partner portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitCandidate = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadJob || !cResume) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('full_name', cName.trim());
      fd.append('email', cEmail.trim().toLowerCase());
      if (cPhone.trim()) fd.append('phone', cPhone.trim());
      if (cExp) fd.append('total_experience_years', cExp);
      fd.append('resume', cResume);
      await partnerPortalApi.submitCandidate(uploadJob.id, fd);
      setUploadJob(null);
      setCName(''); setCEmail(''); setCPhone(''); setCExp(''); setCResume(null);
      setInfo('Candidate submitted for review.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit candidate.');
    } finally {
      setBusy(false);
    }
  };

  const submitInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!invFile) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('invoice_no', invNo.trim());
      fd.append('invoice_date', invDate);
      fd.append('amount', invAmt);
      fd.append('tax_amount', invTax || '0');
      if (invJobId) fd.append('job_id', invJobId);
      fd.append('file', invFile);
      await partnerPortalApi.submitInvoice(fd);
      setInvOpen(false);
      setInvNo(''); setInvAmt(''); setInvFile(null);
      setInfo('Commission invoice uploaded.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit invoice.');
    } finally {
      setBusy(false);
    }
  };

  const candCols: Column<PartnerCandidateRow>[] = [
    { key: 'full_name', header: 'Candidate', render: (c) => <div><p className="font-medium">{c.full_name}</p><p className="text-xs font-mono text-muted">{c.email}</p></div> },
    { key: 'job_title', header: 'Job' },
    { key: 'stage', header: 'Stage', render: (c) => <StatusBadge tone={c.stage === 'HIRED' || c.stage === 'OFFERED' ? 'success' : c.stage === 'REJECTED' ? 'error' : 'brand'} dot>{c.stage.replace(/_/g, ' ')}</StatusBadge> },
    { key: 'created_at', header: 'Submitted', align: 'right', render: (c) => <span className="font-mono text-xs text-muted">{formatDate(c.created_at)}</span> },
  ];

  const invCols: Column<PortalInvoiceRow>[] = [
    { key: 'invoice_no', header: 'Invoice #', render: (i) => <span className="font-mono font-semibold">{i.invoice_no}</span> },
    { key: 'invoice_date', header: 'Date', render: (i) => <span className="font-mono text-xs">{formatDate(i.invoice_date)}</span> },
    { key: 'total_amount', header: 'Total', align: 'right', render: (i) => <span className="font-mono">{formatINR(i.total_amount)}</span> },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge tone={i.status === 'PAID' ? 'success' : i.status === 'APPROVED' ? 'brand' : i.status === 'REJECTED' ? 'error' : 'info'}>{i.status}</StatusBadge> },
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Assigned Open Jobs" value={String(jobs.length)} icon={<Briefcase size={18} />} accent="brand" />
        <StatCard label="Submitted Candidates" value={String(candidates.length)} icon={<Upload size={18} />} accent="accent" />
        <StatCard label="Hired" value={String(candidates.filter((c) => c.stage === 'HIRED').length)} icon={<CheckCircle2 size={18} />} accent="success" />
      </div>

      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted mb-3">Assigned Open Jobs</h2>
        {jobs.length === 0 ? (
          <Card><EmptyState title="No open jobs assigned" /></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jobs.map((j) => (
              <Card key={j.id} title={j.title} subtitle={`${j.job_code} · ${j.work_location ?? 'Remote'} · ${j.openings - j.filled_count} openings`}
                action={<Button size="sm" onClick={() => setUploadJob(j)} leftIcon={<Upload size={13} />}>Submit Resume</Button>}
              >
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>Commission: <strong className="font-mono text-primary dark:text-gray-200">{j.commission_type === 'PERCENT_OF_CTC' ? `${j.commission_value}% CTC` : formatINR(j.commission_value)}</strong></span>
                  <span className="font-mono">{j.my_candidates} submitted</span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Card padded={false} title="My Submitted Candidates" subtitle="Click a candidate to view stage timeline (internal scores & feedback are private)">
        <DataTable columns={candCols} rows={candidates} rowKey={(c) => String(c.id)} loading={loading} onRowClick={(c) => partnerPortalApi.candidateDetail(c.id).then(setCandDetail)} emptyState={<EmptyState title="No submissions yet" />} />
      </Card>

      <Card padded={false} title="Commission Invoices" action={<Button size="sm" variant="secondary" leftIcon={<Plus size={14} />} onClick={() => setInvOpen(true)}>Upload Invoice</Button>}>
        <DataTable columns={invCols} rows={invoices} rowKey={(i) => String(i.id)} loading={loading} emptyState={<EmptyState icon={<Receipt size={20} />} title="No invoices submitted" />} />
      </Card>

      {uploadJob && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setUploadJob(null)} />
          <form onSubmit={submitCandidate} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-3">
            <div className="flex justify-between items-center"><h3 className="text-base font-semibold">Submit Candidate — {uploadJob.job_code}</h3><button type="button" onClick={() => setUploadJob(null)}><X size={18} /></button></div>
            <FormInput label="Full Name" required value={cName} onChange={(e) => setCName(e.target.value)} />
            <FormInput label="Email" type="email" required value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Phone" value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
              <FormInput label="Experience (yrs)" type="number" min={0} value={cExp} onChange={(e) => setCExp(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Resume File (Required) *</label>
              <input type="file" required accept=".pdf,.doc,.docx" onChange={(e) => setCResume(e.target.files?.[0] ?? null)} className="text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" onClick={() => setUploadJob(null)}>Cancel</Button><Button type="submit" isLoading={busy} leftIcon={<Send size={13} />}>Submit</Button></div>
          </form>
        </div>
      )}

      {invOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setInvOpen(false)} />
          <form onSubmit={submitInvoice} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-3">
            <div className="flex justify-between items-center"><h3 className="text-base font-semibold">Upload Commission Invoice</h3><button type="button" onClick={() => setInvOpen(false)}><X size={18} /></button></div>
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Invoice No" required value={invNo} onChange={(e) => setInvNo(e.target.value)} className="font-mono" />
              <FormInput label="Invoice Date" type="date" required value={invDate} onChange={(e) => setInvDate(e.target.value)} />
              <FormInput label="Amount" type="number" required min={1} value={invAmt} onChange={(e) => setInvAmt(e.target.value)} />
              <FormInput label="Tax (GST)" type="number" min={0} value={invTax} onChange={(e) => setInvTax(e.target.value)} />
            </div>
            <FormSelect label="Related Job (optional)" placeholder="None" value={invJobId} onChange={(e) => setInvJobId(e.target.value)} options={jobs.map((j) => ({ label: `${j.job_code} — ${j.title}`, value: String(j.id) }))} />
            <div>
              <label className="block text-xs font-medium mb-1">Invoice PDF *</label>
              <input type="file" required accept=".pdf,.png,.jpg" onChange={(e) => setInvFile(e.target.files?.[0] ?? null)} className="text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" onClick={() => setInvOpen(false)}>Cancel</Button><Button type="submit" variant="secondary" isLoading={busy}>Upload Invoice</Button></div>
          </form>
        </div>
      )}

      <SlideOverDrawer open={Boolean(candDetail)} onClose={() => setCandDetail(null)} title={candDetail?.full_name} subtitle={candDetail?.job_title}>
        {candDetail && (
          <div className="space-y-3 text-xs">
            <StatusBadge tone="brand">{candDetail.stage.replace(/_/g, ' ')}</StatusBadge>
            <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
              {candDetail.timeline.map((t, idx) => (
                <div key={idx} className="px-4 py-2.5 flex justify-between">
                  <span className="font-medium">{t.stage.replace(/_/g, ' ')}</span>
                  <span className="font-mono text-muted">{formatDateTime(t.changed_at)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
