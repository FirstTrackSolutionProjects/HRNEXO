import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Check, CheckCircle2, Download, Edit2, FileSpreadsheet, Plus, Receipt, Send, Users, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, SlideOverDrawer, StatusBadge, type Column } from '@/components/ui';
import { useFeatureFlag } from '@/hooks/useFeatureFlag';
import { ApiError } from '@/lib/api';
import { hrPartnersApi } from '@/lib/employeePartnerApi';
import type { ComplianceReceiptRow, HrPartnerInvoiceRow, PartnerRow, StatutorySummaryRow } from '@/types/employee-partner';
import { formatDate, formatINR } from '@/utils/format';

export function HrPartnersPage() {
  const complianceGate = useFeatureFlag('compliance_partner');
  const [tab, setTab] = useState<'partners' | 'invoices' | 'compliance'>('partners');
  const [partners, setPartners] = useState<PartnerRow[]>([]);
  const [invoices, setInvoices] = useState<HrPartnerInvoiceRow[]>([]);
  const [summaries, setSummaries] = useState<StatutorySummaryRow[]>([]);
  const [receipts, setReceipts] = useState<ComplianceReceiptRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editPartner, setEditPartner] = useState<PartnerRow | null>(null);
  const [pType, setPType] = useState<'HIRING' | 'COMPLIANCE_CA'>('HIRING');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [commType, setCommType] = useState<'PERCENT_OF_CTC' | 'FIXED'>('PERCENT_OF_CTC');
  const [commVal, setCommVal] = useState('8.33');
  const [payTerms, setPayTerms] = useState('30');

  const [partnerDetail, setPartnerDetail] = useState<{
    partner: PartnerRow;
    assignments: Array<{ job_id: number; job_code: string; title: string; status: string; commission_type: string; commission_value: number; revoked_at: string | null }>;
  } | null>(null);

  const [invModal, setInvModal] = useState<{ inv: HrPartnerInvoiceRow; status: 'APPROVED' | 'REJECTED' | 'PAID' } | null>(null);
  const [invRemarks, setInvRemarks] = useState('');
  const [invPaidOn, setInvPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [invPayRef, setInvPayRef] = useState('');

  const [sumType, setSumType] = useState<'PF' | 'ESI' | 'TDS'>('PF');
  const [sumYear, setSumYear] = useState(String(new Date().getFullYear()));
  const [sumMonth, setSumMonth] = useState(String(new Date().getMonth() + 1));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, iRes, sRes, rRes] = await Promise.all([
        hrPartnersApi.list({ limit: 100 }),
        hrPartnersApi.invoices({ limit: 100 }),
        complianceGate.enabled ? hrPartnersApi.complianceSummaries().catch(() => []) : Promise.resolve([]),
        complianceGate.enabled ? hrPartnersApi.complianceReceipts().catch(() => []) : Promise.resolve([]),
      ]);
      setPartners(pRes.data);
      setInvoices(iRes.data);
      setSummaries(sRes);
      setReceipts(rRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load partner data.');
    } finally {
      setLoading(false);
    }
  }, [complianceGate.enabled]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreatePartner = () => {
    setEditPartner(null);
    setPType('HIRING');
    setCompanyName('');
    setContactName('');
    setEmail('');
    setPhone('');
    setGstNumber('');
    setCommType('PERCENT_OF_CTC');
    setCommVal('8.33');
    setPayTerms('30');
    setCreateOpen(true);
  };

  const openEditPartner = (p: PartnerRow) => {
    setEditPartner(p);
    setPType(p.partner_type);
    setCompanyName(p.company_name);
    setContactName(p.contact_name);
    setEmail(p.email);
    setPhone(p.phone ?? '');
    setGstNumber(p.gst_number ?? '');
    setCommType(p.commission_type);
    setCommVal(String(p.commission_value));
    setPayTerms(String(p.payment_terms_days ?? 30));
    setCreateOpen(true);
  };

  const savePartner = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (editPartner) {
        await hrPartnersApi.update(editPartner.id, {
          company_name: companyName.trim(),
          contact_name: contactName.trim(),
          phone: phone.trim() || undefined,
          gst_number: gstNumber.trim() || undefined,
          commission_type: commType,
          commission_value: Number(commVal || 0),
          payment_terms_days: Number(payTerms || 30),
        });
        setInfo('Partner details updated.');
      } else {
        await hrPartnersApi.create({
          partner_type: pType,
          company_name: companyName.trim(),
          contact_name: contactName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
          gst_number: gstNumber.trim() || undefined,
          commission_type: commType,
          commission_value: Number(commVal || 0),
          payment_terms_days: Number(payTerms || 30),
          send_invite: true,
        });
        setInfo('Partner created and invitation queued.');
      }
      setCreateOpen(false);
      setEditPartner(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save partner.');
    } finally {
      setBusy(false);
    }
  };

  const submitInvoiceReview = async () => {
    if (!invModal) return;
    setBusy(true);
    setError(null);
    try {
      await hrPartnersApi.reviewInvoice(invModal.inv.id, {
        status: invModal.status,
        remarks: invRemarks.trim() || undefined,
        ...(invModal.status === 'PAID'
          ? {
              paid_on: invPaidOn || undefined,
              payment_reference: invPayRef.trim() || undefined,
            }
          : {}),
      });
      setInvModal(null);
      setInvRemarks('');
      setInvPayRef('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to review invoice.');
    } finally {
      setBusy(false);
    }
  };

  const generateSummary = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await hrPartnersApi.generateComplianceSummary({
        summary_type: sumType,
        year: Number(sumYear),
        month: Number(sumMonth),
      });
      setInfo(`Generated ${sumType} summary for ${sumYear}-${sumMonth}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to generate summary.');
    } finally {
      setBusy(false);
    }
  };

  const downloadBlob = async (p: Promise<Blob>, filename: string) => {
    const blob = await p;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const partnerCols: Column<PartnerRow>[] = [
    {
      key: 'company_name',
      header: 'Partner',
      render: (p) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{p.company_name}</p>
          <p className="text-xs text-muted">{p.contact_name} · <span className="font-mono">{p.email}</span></p>
        </div>
      ),
    },
    { key: 'partner_type', header: 'Type', render: (p) => <StatusBadge tone={p.partner_type === 'COMPLIANCE_CA' ? 'accent' : 'brand'}>{p.partner_type}</StatusBadge> },
    {
      key: 'commission_value',
      header: 'Commission',
      render: (p) => <span className="font-mono text-xs">{p.partner_type === 'HIRING' ? (p.commission_type === 'PERCENT_OF_CTC' ? `${p.commission_value}%` : formatINR(p.commission_value)) : 'CA Firm'}</span>,
    },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge tone={p.status === 'ACTIVE' ? 'success' : p.status === 'INVITED' ? 'info' : 'error'}>{p.status}</StatusBadge> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1.5" onClick={(ev) => ev.stopPropagation()}>
          <Button size="sm" variant="ghost" onClick={() => openEditPartner(p)} title="Edit Partner"><Edit2 size={13} /></Button>
          {p.status === 'INVITED' && (
            <Button size="sm" variant="outline" onClick={() => hrPartnersApi.resendInvite(p.id).then(() => setInfo('Invite resent.'))} leftIcon={<Send size={12} />}>Resend</Button>
          )}
          {p.status === 'ACTIVE' ? (
            <Button size="sm" variant="outline" onClick={() => hrPartnersApi.setStatus(p.id, 'SUSPENDED').then(load)}>Suspend</Button>
          ) : p.status === 'SUSPENDED' ? (
            <Button size="sm" variant="secondary" onClick={() => hrPartnersApi.setStatus(p.id, 'ACTIVE').then(load)}>Activate</Button>
          ) : null}
          {p.status !== 'TERMINATED' && (
            <Button size="sm" variant="ghost" onClick={() => hrPartnersApi.setStatus(p.id, 'TERMINATED').then(load)}><span className="text-error text-xs">Terminate</span></Button>
          )}
        </div>
      ),
    },
  ];

  const invoiceCols: Column<HrPartnerInvoiceRow>[] = [
    { key: 'invoice_no', header: 'Invoice', render: (i) => <div><p className="font-mono font-semibold">{i.invoice_no}</p><p className="text-xs text-muted">{i.partner} {i.job_title ? `· ${i.job_title}` : ''}</p></div> },
    { key: 'total_amount', header: 'Total', align: 'right', render: (i) => <span className="font-mono font-medium">{formatINR(i.total_amount)}</span> },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge tone={i.status === 'PAID' ? 'success' : i.status === 'APPROVED' ? 'brand' : i.status === 'REJECTED' ? 'error' : 'info'}>{i.status}</StatusBadge> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (i) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => downloadBlob(hrPartnersApi.downloadInvoice(i.id), `${i.invoice_no}.pdf`)}><Download size={13} /></Button>
          {i.status === 'SUBMITTED' && (
            <>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => { setInvRemarks(''); setInvModal({ inv: i, status: 'APPROVED' }); }}><Check size={13} className="text-success" /></Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => { setInvRemarks(''); setInvModal({ inv: i, status: 'REJECTED' }); }}><X size={13} className="text-error" /></Button>
            </>
          )}
          {i.status === 'APPROVED' && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setInvRemarks(''); setInvPayRef(''); setInvModal({ inv: i, status: 'PAID' }); }}>Mark Paid</Button>
          )}
        </div>
      ),
    },
  ];

  const sumCols: Column<StatutorySummaryRow>[] = [
    { key: 'summary_type', header: 'Type', render: (s) => <StatusBadge tone="brand">{s.summary_type}</StatusBadge> },
    { key: 'period_year', header: 'Period', render: (s) => <span className="font-mono">{s.period_year}-{String(s.period_month).padStart(2, '0')}</span> },
    { key: 'employee_count', header: 'Headcount', align: 'right', render: (s) => <span className="font-mono">{s.employee_count}</span> },
    { key: 'total_wages', header: 'Wages', align: 'right', render: (s) => <span className="font-mono">{formatINR(s.total_wages)}</span> },
    { key: 'employee_contribution', header: 'Emp / Er / TDS', align: 'right', render: (s) => <span className="font-mono text-xs">{formatINR(s.employee_contribution)} / {formatINR(s.employer_contribution)} / {formatINR(s.tax_deducted)}</span> },
    { key: 'receipts', header: 'CA Receipts', align: 'center', render: (s) => <StatusBadge tone={(s.receipts ?? 0) > 0 ? 'success' : 'neutral'}>{s.receipts ?? 0}</StatusBadge> },
    { key: 'generated_at', header: 'Generated', align: 'right', render: (s) => <span className="font-mono text-xs text-muted">{formatDate(s.generated_at)}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Partner & Compliance Management</h1>
          <p className="text-sm text-muted mt-0.5">Onboard hiring agencies and CA firms, review commission invoices, and publish PF/ESI/TDS summaries.</p>
        </div>
        <Button leftIcon={<Plus size={16} />} onClick={openCreatePartner}>Add Partner</Button>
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

      <div className="flex items-center gap-2 border-b border-border dark:border-gray-800 overflow-x-auto">
        <button type="button" onClick={() => setTab('partners')} className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${tab === 'partners' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'}`}>
          <Users size={15} /> Partners ({partners.length})
        </button>
        <button type="button" onClick={() => setTab('invoices')} className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${tab === 'invoices' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'}`}>
          <Receipt size={15} /> Commission Invoices ({invoices.length})
        </button>
        {complianceGate.enabled && (
          <button type="button" onClick={() => setTab('compliance')} className={`h-10 px-4 text-sm font-medium border-b-2 inline-flex items-center gap-2 ${tab === 'compliance' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'}`}>
            <FileSpreadsheet size={15} /> CA Compliance ({summaries.length})
          </button>
        )}
      </div>

      {tab === 'partners' && (
        <Card padded={false} title="External Partners">
          <DataTable
            columns={partnerCols}
            rows={partners}
            rowKey={(p) => String(p.id)}
            onRowClick={async (p) => setPartnerDetail(await hrPartnersApi.get(p.id))}
            loading={loading}
            emptyState={<EmptyState title="No partners added yet" />}
          />
        </Card>
      )}
      {tab === 'invoices' && (
        <Card padded={false} title="Hiring Partner Invoices"><DataTable columns={invoiceCols} rows={invoices} rowKey={(i) => String(i.id)} loading={loading} emptyState={<EmptyState title="No invoices submitted" />} /></Card>
      )}
      {tab === 'compliance' && (
        <div className="space-y-6">
          <Card title="Generate Statutory Summary" subtitle="Aggregated totals from APPROVED/PAID payroll runs">
            <form onSubmit={generateSummary} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <FormSelect label="Type" value={sumType} onChange={(e) => setSumType(e.target.value as 'PF' | 'ESI' | 'TDS')} options={[{ label: 'PF', value: 'PF' }, { label: 'ESI', value: 'ESI' }, { label: 'TDS', value: 'TDS' }]} />
              <FormInput label="Year" type="number" value={sumYear} onChange={(e) => setSumYear(e.target.value)} />
              <FormInput label="Month" type="number" min={1} max={12} value={sumMonth} onChange={(e) => setSumMonth(e.target.value)} />
              <Button type="submit" variant="secondary" isLoading={busy}>Generate Summary</Button>
            </form>
          </Card>
          <Card padded={false} title="Published Statutory Summaries"><DataTable columns={sumCols} rows={summaries} rowKey={(s) => String(s.id)} loading={loading} emptyState={<EmptyState title="No compliance summaries generated yet" />} /></Card>
          <Card title="CA Filing Receipts" subtitle="Verify and download uploaded statutory challans and filing receipts">
            {receipts.length === 0 ? (
              <p className="text-xs text-muted py-4 text-center">No CA receipts uploaded yet.</p>
            ) : (
              <div className="divide-y divide-border dark:divide-gray-800 text-xs">
                {receipts.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium">{r.summary_type} {r.period_year}-{String(r.period_month).padStart(2, '0')} · {r.partner_name}</p>
                      <p className="text-muted font-mono">
                        Filed {r.filed_on ? formatDate(r.filed_on) : formatDate(r.created_at)} {r.reference_no ? `· Ref ${r.reference_no}` : ''}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadBlob(hrPartnersApi.downloadComplianceReceipt(r.id), `receipt-${r.id}.pdf`)}
                      leftIcon={<Download size={13} />}
                    >
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCreateOpen(false)} />
          <form onSubmit={savePartner} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex justify-between items-center"><h3 className="text-base font-semibold">{editPartner ? `Edit ${editPartner.company_name}` : 'Add External Partner'}</h3><button type="button" onClick={() => setCreateOpen(false)}><X size={18} /></button></div>
            {!editPartner && (
              <FormSelect label="Partner Type" value={pType} onChange={(e) => setPType(e.target.value as 'HIRING' | 'COMPLIANCE_CA')} options={[{ label: 'Hiring Agency', value: 'HIRING' }, ...(complianceGate.enabled ? [{ label: 'Compliance / CA Firm', value: 'COMPLIANCE_CA' }] : [])]} />
            )}
            <FormInput label="Company Name" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            <FormInput label="Contact Name" required value={contactName} onChange={(e) => setContactName(e.target.value)} />
            {!editPartner && <FormInput label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <FormInput label="GST Number" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} className="font-mono" />
            </div>
            {pType === 'HIRING' && (
              <div className="grid grid-cols-3 gap-3">
                <FormSelect label="Commission" value={commType} onChange={(e) => setCommType(e.target.value as 'PERCENT_OF_CTC' | 'FIXED')} options={[{ label: '% of CTC', value: 'PERCENT_OF_CTC' }, { label: 'Fixed', value: 'FIXED' }]} />
                <FormInput label="Value" type="number" step="0.01" value={commVal} onChange={(e) => setCommVal(e.target.value)} />
                <FormInput label="Terms (days)" type="number" min={1} value={payTerms} onChange={(e) => setPayTerms(e.target.value)} />
              </div>
            )}
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button type="submit" variant="secondary" isLoading={busy}>{editPartner ? 'Save Changes' : 'Create & Invite'}</Button></div>
          </form>
        </div>
      )}

      {invModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setInvModal(null)} />
          <div className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">
              {invModal.status === 'PAID' ? `Mark ${invModal.inv.invoice_no} Paid` : `${invModal.status === 'APPROVED' ? 'Approve' : 'Reject'} ${invModal.inv.invoice_no}`}
            </h3>
            {invModal.status === 'PAID' && (
              <div className="grid grid-cols-2 gap-3">
                <FormInput label="Paid On" type="date" value={invPaidOn} onChange={(e) => setInvPaidOn(e.target.value)} />
                <FormInput label="Payment Reference" value={invPayRef} onChange={(e) => setInvPayRef(e.target.value)} placeholder="UTR / NEFT" />
              </div>
            )}
            <FormInput label="Remarks (optional)" value={invRemarks} onChange={(e) => setInvRemarks(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setInvModal(null)}>Cancel</Button>
              <Button variant={invModal.status === 'REJECTED' ? 'danger' : 'secondary'} isLoading={busy} onClick={submitInvoiceReview}>Confirm</Button>
            </div>
          </div>
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(partnerDetail)}
        onClose={() => setPartnerDetail(null)}
        title={partnerDetail?.partner.company_name ?? 'Partner Details'}
        subtitle={partnerDetail ? `${partnerDetail.partner.partner_type} · ${partnerDetail.partner.contact_name}` : ''}
      >
        {partnerDetail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border dark:border-gray-800 p-4">
              <div><p className="text-muted">Email</p><p className="font-mono">{partnerDetail.partner.email}</p></div>
              <div><p className="text-muted">Phone</p><p className="font-mono">{partnerDetail.partner.phone ?? '—'}</p></div>
              <div><p className="text-muted">GST</p><p className="font-mono">{partnerDetail.partner.gst_number ?? '—'}</p></div>
              <div><p className="text-muted">Terms</p><p className="font-mono">{partnerDetail.partner.payment_terms_days} days</p></div>
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-muted mb-2">Assigned Job Requisitions</h4>
              {partnerDetail.assignments.length === 0 ? (
                <p className="text-muted">No job assignments yet.</p>
              ) : (
                <div className="space-y-2">
                  {partnerDetail.assignments.map((a) => (
                    <div key={a.job_id} className="rounded-lg border border-border dark:border-gray-800 px-3 py-2 flex justify-between">
                      <span><strong>{a.job_code}</strong> · {a.title}</span>
                      <StatusBadge tone={a.revoked_at ? 'error' : 'brand'}>{a.revoked_at ? 'REVOKED' : a.status}</StatusBadge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
