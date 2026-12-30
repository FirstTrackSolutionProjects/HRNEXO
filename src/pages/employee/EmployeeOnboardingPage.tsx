import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileCheck,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button, Card, EmptyState, FormInput, FormSelect, StatusBadge } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { essApi } from '@/lib/employeePartnerApi';
import type { EmployeeFullProfileResponse } from '@/types/hr';
import { formatDate } from '@/utils/format';

const DOC_TYPES = [
  { label: 'PAN Card', value: 'PAN_CARD' },
  { label: 'Aadhaar Card', value: 'AADHAAR_CARD' },
  { label: 'Alternative ID', value: 'ALT_ID' },
  { label: 'Cancelled Cheque / Passbook', value: 'CANCELLED_CHEQUE' },
  { label: 'Passport Photo', value: 'PHOTO' },
  { label: 'Education Certificate', value: 'EDUCATION_CERTIFICATE' },
  { label: 'Experience / Relieving Letter', value: 'EXPERIENCE_LETTER' },
  { label: 'Last 3 Salary Slips', value: 'SALARY_SLIPS' },
  { label: 'Form 16 / Previous Tax Doc', value: 'FORM_16' },
  { label: 'PF Form 11', value: 'PF_FORM_11' },
  { label: 'ESIC Form 1', value: 'ESIC_FORM_1' },
  { label: 'Gratuity Form F', value: 'GRATUITY_FORM_F' },
  { label: 'Signed Offer / Appointment Letter', value: 'SIGNED_OFFER_LETTER' },
  { label: 'NDA', value: 'NDA' },
];

export function EmployeeOnboardingPage() {
  const [data, setData] = useState<EmployeeFullProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Editable sections
  const [legalName, setLegalName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('UNDISCLOSED');
  const [phone, setPhone] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postal, setPostal] = useState('');
  const [sameAddr, setSameAddr] = useState(true);
  const [permAddr, setPermAddr] = useState('');
  const [emgName, setEmgName] = useState('');
  const [emgRel, setEmgRel] = useState('');
  const [emgPhone, setEmgPhone] = useState('');

  const [pan, setPan] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [taxRegime, setTaxRegime] = useState<'NEW' | 'OLD'>('NEW');
  const [accHolder, setAccHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAcc, setBankAcc] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [uan, setUan] = useState('');

  const [epfApp, setEpfApp] = useState(true);
  const [form11, setForm11] = useState(false);
  const [esicApp, setEsicApp] = useState(false);
  const [esicNo, setEsicNo] = useState('');
  const [bgv, setBgv] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [offerSigned, setOfferSigned] = useState(false);
  const [ndaAck, setNdaAck] = useState(false);
  const [cocAck, setCocAck] = useState(false);
  const [poshAck, setPoshAck] = useState(false);

  // Education & Prev Emp quick forms
  const [eduQual, setEduQual] = useState('');
  const [eduInst, setEduInst] = useState('');
  const [eduYear, setEduYear] = useState('');
  const [prevComp, setPrevComp] = useState('');
  const [prevDesg, setPrevDesg] = useState('');
  const [prevStart, setPrevStart] = useState('');
  const [prevEnd, setPrevEnd] = useState('');

  // Document upload
  const [docType, setDocType] = useState('PAN_CARD');
  const [docTitle, setDocTitle] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [replaceDocId, setReplaceDocId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await essApi.myOnboarding();
      setData(res);
      const e = res.employee;
      setLegalName(e.full_legal_name ?? `${e.first_name} ${e.last_name}`);
      setDob(e.date_of_birth ? String(e.date_of_birth).slice(0, 10) : '');
      setGender(e.gender ?? 'UNDISCLOSED');
      setPhone(e.phone ?? '');
      setPersonalEmail(e.personal_email ?? '');
      setAddrLine(e.address_line ?? '');
      setCity(e.city ?? '');
      setStateName(e.state ?? '');
      setPostal(e.postal_code ?? '');
      setSameAddr(Boolean(e.same_as_current_address));
      setPermAddr(e.permanent_address_line ?? '');
      setEmgName(e.emergency_contact_name ?? '');
      setEmgRel(e.emergency_contact_relation ?? '');
      setEmgPhone(e.emergency_contact_phone ?? '');
      setTaxRegime(e.tax_regime ?? 'NEW');
      setAccHolder(e.bank_account_holder ?? '');
      setBankName(e.bank_name ?? '');
      setEpfApp(Boolean(e.epf_applicable ?? 1));
      setForm11(Boolean(e.epf_form11_submitted));
      setEsicApp(Boolean(e.esic_applicable));
      setEsicNo(e.esic_number ?? '');
      const c = (e.consents_json ?? {}) as Record<string, boolean>;
      setBgv(Boolean(c.bgv_consent));
      setPrivacy(Boolean(c.data_privacy_consent));
      setOfferSigned(Boolean(c.offer_letter_signed));
      setNdaAck(Boolean(c.nda_acknowledged));
      setCocAck(Boolean(c.code_of_conduct_acknowledged));
      setPoshAck(Boolean(c.posh_acknowledged));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load onboarding details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const updated = await essApi.updateMyOnboarding({
        full_legal_name: legalName.trim() || undefined,
        date_of_birth: dob || undefined,
        gender,
        phone: phone.trim() || undefined,
        personal_email: personalEmail.trim().toLowerCase() || undefined,
        address_line: addrLine.trim() || undefined,
        city: city.trim() || undefined,
        state: stateName.trim() || undefined,
        postal_code: postal.trim() || undefined,
        same_as_current_address: sameAddr,
        permanent_address_line: sameAddr ? addrLine.trim() || undefined : permAddr.trim() || undefined,
        emergency_contact_name: emgName.trim() || undefined,
        emergency_contact_relation: emgRel.trim() || undefined,
        emergency_contact_phone: emgPhone.trim() || undefined,
        tax_regime: taxRegime,
        ...(pan.trim() ? { pan_number: pan.trim().toUpperCase() } : {}),
        ...(aadhaar.trim() ? { aadhaar_number: aadhaar.trim() } : {}),
        ...(accHolder.trim() ? { bank_account_holder: accHolder.trim() } : {}),
        ...(bankName.trim() ? { bank_name: bankName.trim() } : {}),
        ...(bankAcc.trim() ? { bank_account_no: bankAcc.trim() } : {}),
        ...(ifsc.trim() ? { ifsc_code: ifsc.trim().toUpperCase() } : {}),
        ...(uan.trim() ? { uan_number: uan.trim() } : {}),
        epf_applicable: epfApp,
        epf_form11_submitted: form11,
        esic_applicable: esicApp,
        esic_number: esicApp && esicNo.trim() ? esicNo.trim() : undefined,
        consents_json: {
          bgv_consent: bgv,
          data_privacy_consent: privacy,
          offer_letter_signed: offerSigned,
          nda_acknowledged: ndaAck,
          code_of_conduct_acknowledged: cocAck,
          posh_acknowledged: poshAck,
        },
      });
      setData(updated);
      setPan('');
      setAadhaar('');
      setBankAcc('');
      setIfsc('');
      setUan('');
      setInfo('Onboarding information saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save onboarding details.');
    } finally {
      setBusy(false);
    }
  };

  const uploadDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!docFile) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const fd = new FormData();
      fd.append('doc_type', docType);
      if (docTitle.trim()) fd.append('title', docTitle.trim());
      if (replaceDocId) fd.append('replace_doc_id', String(replaceDocId));
      fd.append('file', docFile);
      await essApi.uploadMyDocument(fd);
      setDocFile(null);
      setDocTitle('');
      setReplaceDocId(null);
      setInfo('Document uploaded for HR verification.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload document.');
    } finally {
      setBusy(false);
    }
  };

  const downloadDoc = async (docId: number, name: string | null) => {
    const blob = await essApi.downloadMyUploadedDocument(docId);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name || `document-${docId}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addEdu = async (e: FormEvent) => {
    e.preventDefault();
    if (!eduQual.trim() || !eduInst.trim()) return;
    await essApi.addMyEducation({ qualification: eduQual.trim(), institution: eduInst.trim(), passing_year: eduYear ? Number(eduYear) : null });
    setEduQual(''); setEduInst(''); setEduYear('');
    await load();
  };

  const addPrev = async (e: FormEvent) => {
    e.preventDefault();
    if (!prevComp.trim()) return;
    await essApi.addMyPreviousEmployment({ company_name: prevComp.trim(), designation: prevDesg.trim() || null, start_date: prevStart || null, end_date: prevEnd || null });
    setPrevComp(''); setPrevDesg(''); setPrevStart(''); setPrevEnd('');
    await load();
  };

  const submitForReview = async () => {
    setBusy(true);
    setError(null);
    try {
      setData(await essApi.submitMyOnboarding());
      setInfo('Onboarding submitted for HR verification.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit onboarding.');
    } finally {
      setBusy(false);
    }
  };

  const emp = data?.employee;
  const lockedByHr = Boolean(emp?.onboarding_verified_at);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">My Onboarding Portal</h1>
          <p className="text-sm text-muted mt-0.5">
            Complete missing personal, KYC, bank, education, employment & statutory declarations. Pre-filled job details remain locked.
          </p>
        </div>
        {data && !lockedByHr && (
          <Button variant="secondary" isLoading={busy} onClick={submitForReview} leftIcon={<Send size={14} />}>
            {emp?.onboarding_submitted_at ? 'Re-submit to HR' : 'Submit Onboarding'}
          </Button>
        )}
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

      {data && (
        <Card title={`Onboarding Progress — ${data.progress.overall_percent}%`} subtitle={lockedByHr ? 'Verified & approved by HR' : emp?.onboarding_submitted_at ? `Submitted ${formatDate(emp.onboarding_submitted_at)}` : 'In Progress'}>
          <div className="space-y-3 text-xs">
            <div className="h-2.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
              <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${data.progress.overall_percent}%` }} />
            </div>
            <div className="flex flex-wrap gap-4 text-muted">
              <span>Profile: <strong className="text-primary dark:text-gray-200">{data.progress.profile_percent}%</strong></span>
              <span>Documents Uploaded: <strong className="text-primary dark:text-gray-200">{data.progress.uploaded_docs}</strong> ({data.progress.verified_docs} verified)</span>
              <span>HR Checklist: <strong className="text-primary dark:text-gray-200">{data.progress.completed_tasks}/{data.progress.total_tasks}</strong></span>
            </div>
            {emp && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border dark:border-gray-800">
                <div><span className="text-muted">Code (Locked)</span><p className="font-mono font-semibold">{emp.employee_code}</p></div>
                <div><span className="text-muted">Work Email (Locked)</span><p className="font-mono truncate">{emp.work_email}</p></div>
                <div><span className="text-muted">Dept / Role</span><p>{emp.department_name ?? '—'} · {emp.designation_title ?? '—'}</p></div>
                <div><span className="text-muted">Joining Date</span><p className="font-mono">{formatDate(emp.date_of_joining)}</p></div>
              </div>
            )}
          </div>
        </Card>
      )}

      {!loading && emp && (
        <>
          <form onSubmit={saveProfile} className="space-y-6">
            <Card title="1. Personal, Address & Emergency Contact">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormInput label="Full Legal Name" disabled={lockedByHr} value={legalName} onChange={(e) => setLegalName(e.target.value)} />
                <FormInput label="Date of Birth" type="date" disabled={lockedByHr} value={dob} onChange={(e) => setDob(e.target.value)} />
                <FormSelect label="Gender" disabled={lockedByHr} value={gender} onChange={(e) => setGender(e.target.value)} options={[
                  { label: 'Undisclosed', value: 'UNDISCLOSED' }, { label: 'Male', value: 'MALE' }, { label: 'Female', value: 'FEMALE' }, { label: 'Other', value: 'OTHER' },
                ]} />
                <FormInput label="Phone" disabled={lockedByHr} value={phone} onChange={(e) => setPhone(e.target.value)} />
                <FormInput label="Personal Email" type="email" disabled={lockedByHr} value={personalEmail} onChange={(e) => setPersonalEmail(e.target.value)} />
                <FormInput label="Current Address" disabled={lockedByHr} value={addrLine} onChange={(e) => setAddrLine(e.target.value)} />
                <FormInput label="City" disabled={lockedByHr} value={city} onChange={(e) => setCity(e.target.value)} />
                <FormInput label="State" disabled={lockedByHr} value={stateName} onChange={(e) => setStateName(e.target.value)} />
                <FormInput label="Postal Code" disabled={lockedByHr} value={postal} onChange={(e) => setPostal(e.target.value)} />
              </div>
              <div className="mt-3 space-y-3 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={sameAddr} onChange={(e) => setSameAddr(e.target.checked)} /> Permanent address same as current address</label>
                {!sameAddr && <FormInput label="Permanent Address" disabled={lockedByHr} value={permAddr} onChange={(e) => setPermAddr(e.target.value)} />}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormInput label="Emergency Contact Name" disabled={lockedByHr} value={emgName} onChange={(e) => setEmgName(e.target.value)} />
                  <FormInput label="Relationship" disabled={lockedByHr} value={emgRel} onChange={(e) => setEmgRel(e.target.value)} />
                  <FormInput label="Emergency Phone" disabled={lockedByHr} value={emgPhone} onChange={(e) => setEmgPhone(e.target.value)} />
                </div>
              </div>
            </Card>

            <Card title="2. Identity, Bank & Statutory Declarations" subtitle="Existing verified numbers are masked for privacy; leave blank to keep current values">
              <div className="rounded-lg bg-brand-50/70 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 px-3 py-2 mb-3 flex items-center gap-2 text-xs text-brand-800 dark:text-brand-200">
                <Lock size={14} /> Saved values — PAN: {emp.pan_masked ?? 'Not set'} · Aadhaar: {emp.aadhaar_masked ?? 'Not set'} · Bank Acc: {emp.bank_account_masked ?? 'Not set'} · UAN: {emp.uan_masked ?? 'Not set'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormInput label="Update PAN" disabled={lockedByHr} placeholder={emp.pan_masked ?? 'ABCDE1234F'} value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="Update Aadhaar" disabled={lockedByHr} placeholder={emp.aadhaar_masked ?? '12-digit Aadhaar'} value={aadhaar} onChange={(e) => setAadhaar(e.target.value)} className="font-mono" />
                <FormSelect label="Tax Regime" disabled={lockedByHr} value={taxRegime} onChange={(e) => setTaxRegime(e.target.value as 'NEW' | 'OLD')} options={[{ label: 'New Regime', value: 'NEW' }, { label: 'Old Regime', value: 'OLD' }]} />
                <FormInput label="Account Holder Name" disabled={lockedByHr} value={accHolder} onChange={(e) => setAccHolder(e.target.value)} />
                <FormInput label="Bank Name" disabled={lockedByHr} value={bankName} onChange={(e) => setBankName(e.target.value)} />
                <FormInput label="Update Bank Account No." disabled={lockedByHr} placeholder={emp.bank_account_masked ?? 'Account number'} value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} className="font-mono" />
                <FormInput label="Update IFSC Code" disabled={lockedByHr} placeholder={emp.ifsc_masked ?? 'HDFC0001234'} value={ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="Update UAN" disabled={lockedByHr} placeholder={emp.uan_masked ?? '12-digit UAN'} value={uan} onChange={(e) => setUan(e.target.value)} className="font-mono" />
                <FormInput label="ESIC Number (if applicable)" disabled={lockedByHr} value={esicNo} onChange={(e) => setEsicNo(e.target.value)} className="font-mono" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={epfApp} onChange={(e) => setEpfApp(e.target.checked)} /> EPF Applicable</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={form11} onChange={(e) => setForm11(e.target.checked)} /> PF Form 11 Ready</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={esicApp} onChange={(e) => setEsicApp(e.target.checked)} /> ESIC Applicable</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={bgv} onChange={(e) => setBgv(e.target.checked)} /> BGV Consent</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} /> Privacy Consent</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={offerSigned} onChange={(e) => setOfferSigned(e.target.checked)} /> Offer Signed</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={ndaAck} onChange={(e) => setNdaAck(e.target.checked)} /> NDA Acknowledged</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={cocAck} onChange={(e) => setCocAck(e.target.checked)} /> Code of Conduct</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={lockedByHr} checked={poshAck} onChange={(e) => setPoshAck(e.target.checked)} /> POSH Policy</label>
              </div>
              {!lockedByHr && (
                <div className="flex justify-end pt-3">
                  <Button type="submit" variant="secondary" isLoading={busy}>Save Onboarding Profile</Button>
                </div>
              )}
            </Card>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card title="3. Education Records">
              <div className="space-y-3 text-xs">
                {data.educations.map((ed) => (
                  <div key={ed.id} className="flex items-center justify-between border border-border dark:border-gray-800 rounded-lg px-3 py-2">
                    <div>
                      <p className="font-semibold">{ed.qualification}</p>
                      <p className="text-muted">{ed.institution} {ed.passing_year ? `· ${ed.passing_year}` : ''}</p>
                    </div>
                    {!lockedByHr && <button type="button" onClick={() => essApi.deleteMyEducation(ed.id).then(load)} className="text-error"><Trash2 size={13} /></button>}
                  </div>
                ))}
                {!lockedByHr && (
                  <form onSubmit={addEdu} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                    <FormInput placeholder="Degree" required value={eduQual} onChange={(e) => setEduQual(e.target.value)} />
                    <FormInput placeholder="Institution" required value={eduInst} onChange={(e) => setEduInst(e.target.value)} />
                    <FormInput placeholder="Year" type="number" value={eduYear} onChange={(e) => setEduYear(e.target.value)} />
                    <Button type="submit" size="sm" variant="outline" leftIcon={<Plus size={12} />}>Add</Button>
                  </form>
                )}
              </div>
            </Card>

            <Card title="4. Previous Employment">
              <div className="space-y-3 text-xs">
                {data.previous_employments.map((pe) => (
                  <div key={pe.id} className="flex items-center justify-between border border-border dark:border-gray-800 rounded-lg px-3 py-2">
                    <div>
                      <p className="font-semibold">{pe.company_name}</p>
                      <p className="text-muted">{pe.designation ?? '—'} {pe.start_date ? `· ${pe.start_date} to ${pe.end_date ?? 'Present'}` : ''}</p>
                    </div>
                    {!lockedByHr && <button type="button" onClick={() => essApi.deleteMyPreviousEmployment(pe.id).then(load)} className="text-error"><Trash2 size={13} /></button>}
                  </div>
                ))}
                {!lockedByHr && (
                  <form onSubmit={addPrev} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2">
                    <FormInput placeholder="Company" required value={prevComp} onChange={(e) => setPrevComp(e.target.value)} />
                    <FormInput placeholder="Role" value={prevDesg} onChange={(e) => setPrevDesg(e.target.value)} />
                    <FormInput type="date" value={prevStart} onChange={(e) => setPrevStart(e.target.value)} />
                    <FormInput type="date" value={prevEnd} onChange={(e) => setPrevEnd(e.target.value)} />
                    <Button type="submit" size="sm" variant="outline" leftIcon={<Plus size={12} />}>Add</Button>
                  </form>
                )}
              </div>
            </Card>
          </div>

          <Card title="5. Onboarding Document Uploads" subtitle={replaceDocId ? `Replacing Document #${replaceDocId}` : 'Upload required identity, banking, education & compliance documents'}>
            <div className="space-y-4">
              <form onSubmit={uploadDoc} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <FormSelect label="Document Type" value={docType} onChange={(e) => setDocType(e.target.value)} options={DOC_TYPES} />
                <FormInput label="Title (optional)" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="e.g. Semester 8 Marksheet" />
                <div>
                  <label className="block text-xs font-medium mb-1">File (PDF/PNG/JPG/DOCX)</label>
                  <input type="file" required accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} className="text-xs" />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" variant="secondary" isLoading={busy} leftIcon={<Upload size={14} />}>
                    {replaceDocId ? 'Upload Replacement' : 'Upload'}
                  </Button>
                  {replaceDocId && (
                    <Button variant="ghost" onClick={() => setReplaceDocId(null)}>Cancel</Button>
                  )}
                </div>
              </form>

              {data.documents.length === 0 ? (
                <EmptyState icon={<FileCheck size={20} />} title="No onboarding documents uploaded yet" />
              ) : (
                <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl text-xs">
                  {data.documents.map((d) => (
                    <div key={d.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{d.title} <span className="font-mono text-muted">({d.doc_type} · v{d.version})</span></p>
                        <p className="text-muted">
                          {d.file_original_name ?? 'No file'} {d.uploaded_at ? `· Uploaded ${formatDate(d.uploaded_at)}` : ''}
                          {d.remarks ? ` · HR: ${d.remarks}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge tone={d.status === 'VERIFIED' ? 'success' : d.status === 'REJECTED' ? 'error' : 'info'}>
                          {d.status}
                        </StatusBadge>
                        {d.file_original_name && (
                          <Button size="sm" variant="ghost" onClick={() => downloadDoc(d.id, d.file_original_name)} leftIcon={<Download size={13} />}>Download</Button>
                        )}
                        {d.status !== 'VERIFIED' && (
                          <Button size="sm" variant="outline" onClick={() => { setReplaceDocId(d.id); setDocType(d.doc_type); setDocTitle(d.title); }} leftIcon={<RefreshCw size={12} />}>
                            Replace
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
