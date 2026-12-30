import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Lock, Plus, Trash2, Upload, X } from 'lucide-react';
import { Button, FormInput, FormSelect } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrEmployeesApi } from '@/lib/hrApi';
import type { DepartmentRow, DesignationRow, EmployeeRow } from '@/types/hr';

interface AddEmployeeModalProps {
  open: boolean;
  departments: DepartmentRow[];
  designations: DesignationRow[];
  managers: EmployeeRow[];
  onClose: () => void;
  onCreated: (notice?: string) => void;
}

const SECTIONS = [
  { id: 1, label: 'Basic & Contact' },
  { id: 2, label: 'Identity & Tax' },
  { id: 3, label: 'Bank & Payroll' },
  { id: 4, label: 'Education & Exp' },
  { id: 5, label: 'Statutory & Consent' },
  { id: 6, label: 'Org & Comp' },
] as const;

type StagedDoc = { docType: string; title: string; file: File };

export function AddEmployeeModal({
  open,
  departments,
  designations,
  managers,
  onClose,
  onCreated,
}: AddEmployeeModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    employee_code: string;
    invitation?: {
      id: number;
      delivery_email: string;
      email_status: string;
      delivery_mode: string;
      dev_activation_url?: string;
    } | null;
    docWarnings: string[];
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Section 1: Basic & Contact
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER' | 'UNDISCLOSED'>('UNDISCLOSED');
  const [phone, setPhone] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [sameAddress, setSameAddress] = useState(true);
  const [permAddrLine, setPermAddrLine] = useState('');
  const [permCity, setPermCity] = useState('');
  const [permState, setPermState] = useState('');
  const [permPostal, setPermPostal] = useState('');
  const [emgName, setEmgName] = useState('');
  const [emgRel, setEmgRel] = useState('');
  const [emgPhone, setEmgPhone] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // Section 2: Identity & Tax
  const [pan, setPan] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [altIdType, setAltIdType] = useState('PASSPORT');
  const [altIdNo, setAltIdNo] = useState('');
  const [taxRegime, setTaxRegime] = useState<'NEW' | 'OLD'>('NEW');
  const [tax80C, setTax80C] = useState('');
  const [invHra, setInvHra] = useState('');

  // Section 3: Bank & Payroll
  const [accHolder, setAccHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAcc, setBankAcc] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [uan, setUan] = useState('');
  const [prevPf, setPrevPf] = useState('');

  // Section 4: Education & Prev Employment
  const [educations, setEducations] = useState<Array<{ qualification: string; institution: string; board_or_university: string; passing_year: string; grade_or_percentage: string }>>([]);
  const [prevEmps, setPrevEmps] = useState<Array<{ company_name: string; designation: string; start_date: string; end_date: string; last_ctc: string }>>([]);

  // Section 5: Statutory & Compliance
  const [epfApp, setEpfApp] = useState(true);
  const [form11Done, setForm11Done] = useState(false);
  const [epfNominee, setEpfNominee] = useState('');
  const [esicApp, setEsicApp] = useState(false);
  const [esicNo, setEsicNo] = useState('');
  const [form1Done, setForm1Done] = useState(false);
  const [gratApp, setGratApp] = useState(true);
  const [gratNominee, setGratNominee] = useState('');
  const [ptApp, setPtApp] = useState(true);
  const [ptState, setPtState] = useState('Karnataka');
  const [bgvConsent, setBgvConsent] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [offerSigned, setOfferSigned] = useState(false);
  const [ndaAck, setNdaAck] = useState(false);
  const [cocAck, setCocAck] = useState(false);
  const [poshAck, setPoshAck] = useState(false);

  // Section 6: Employment & Org
  const [empCode, setEmpCode] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [doj, setDoj] = useState(() => new Date().toISOString().slice(0, 10));
  const [deptId, setDeptId] = useState('');
  const [desgId, setDesgId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [empType, setEmpType] = useState('FULL_TIME');
  const [location, setLocation] = useState('');
  const [shiftName, setShiftName] = useState('General (09:30 - 18:30)');
  const [noticeDays, setNoticeDays] = useState('30');
  const [basic, setBasic] = useState('');
  const [hra, setHra] = useState('0');
  const [special, setSpecial] = useState('0');
  const [ctcAnnual, setCtcAnnual] = useState('');
  const [sendInvite, setSendInvite] = useState(true);

  const [stagedDocs, setStagedDocs] = useState<StagedDoc[]>([]);

  if (!open) return null;

  const stageFile = (docType: string, title: string, file: File | null) => {
    if (!file) return;
    setStagedDocs((prev) => [...prev.filter((d) => d.docType !== docType || docType === 'EDUCATION_CERTIFICATE' || docType === 'EXPERIENCE_LETTER'), { docType, title, file }]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setStep(1);
      setError('First name and last name are required in Section 1 (Basic Info).');
      return;
    }
    if (!workEmail.trim() || !doj) {
      setStep(6);
      setError('Work email and date of joining are required in Section 6 (Employment).');
      return;
    }
    setBusy(true);
    setError(null);
    setCopiedUrl(false);
    try {
      const payload: Record<string, unknown> = {
        employee_code: empCode.trim() || undefined,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        full_legal_name: legalName.trim() || `${firstName.trim()} ${lastName.trim()}`,
        work_email: workEmail.trim().toLowerCase(),
        personal_email: personalEmail.trim().toLowerCase() || undefined,
        phone: phone.trim() || undefined,
        date_of_birth: dob || undefined,
        gender,
        address_line: addrLine.trim() || undefined,
        city: city.trim() || undefined,
        state: stateName.trim() || undefined,
        postal_code: postalCode.trim() || undefined,
        country: 'IN',
        same_as_current_address: sameAddress,
        permanent_address_line: sameAddress ? addrLine.trim() || undefined : permAddrLine.trim() || undefined,
        permanent_city: sameAddress ? city.trim() || undefined : permCity.trim() || undefined,
        permanent_state: sameAddress ? stateName.trim() || undefined : permState.trim() || undefined,
        permanent_postal_code: sameAddress ? postalCode.trim() || undefined : permPostal.trim() || undefined,
        permanent_country: 'IN',
        emergency_contact_name: emgName.trim() || undefined,
        emergency_contact_relation: emgRel.trim() || undefined,
        emergency_contact_phone: emgPhone.trim() || undefined,
        pan_number: pan.trim().toUpperCase() || undefined,
        aadhaar_number: aadhaar.trim() || undefined,
        alt_id_type: altIdNo.trim() ? altIdType : undefined,
        alt_id_number: altIdNo.trim() || undefined,
        tax_regime: taxRegime,
        tax_declaration_json: tax80C ? { section_80c: Number(tax80C) } : undefined,
        investment_declaration_json: invHra ? { monthly_rent_hra: Number(invHra) } : undefined,
        bank_account_holder: accHolder.trim() || undefined,
        bank_name: bankName.trim() || undefined,
        bank_account_no: bankAcc.trim() || undefined,
        ifsc_code: ifsc.trim().toUpperCase() || undefined,
        uan_number: uan.trim() || undefined,
        previous_pf_number: prevPf.trim() || undefined,
        epf_applicable: epfApp,
        epf_form11_submitted: form11Done,
        epf_nominee_json: epfNominee.trim() ? { nominee_name: epfNominee.trim() } : undefined,
        esic_applicable: esicApp,
        esic_number: esicApp && esicNo.trim() ? esicNo.trim() : undefined,
        esic_form1_submitted: esicApp ? form1Done : false,
        gratuity_applicable: gratApp,
        gratuity_nominee_json: gratNominee.trim() ? { nominee_name: gratNominee.trim(), form_f_submitted: true } : undefined,
        pt_applicable: ptApp,
        pt_state: ptApp && ptState.trim() ? ptState.trim() : undefined,
        consents_json: {
          bgv_consent: bgvConsent,
          data_privacy_consent: privacyConsent,
          offer_letter_signed: offerSigned,
          nda_acknowledged: ndaAck,
          code_of_conduct_acknowledged: cocAck,
          posh_acknowledged: poshAck,
        },
        date_of_joining: doj,
        department_id: deptId ? Number(deptId) : undefined,
        designation_id: desgId ? Number(desgId) : undefined,
        reporting_manager_id: managerId ? Number(managerId) : undefined,
        employment_type: empType,
        work_location: location.trim() || undefined,
        shift_name: shiftName.trim() || undefined,
        notice_period_days: noticeDays ? Number(noticeDays) : undefined,
        educations: educations
          .filter((ed) => ed.qualification.trim() && ed.institution.trim())
          .map((ed) => ({
            qualification: ed.qualification.trim(),
            institution: ed.institution.trim(),
            board_or_university: ed.board_or_university.trim() || undefined,
            passing_year: ed.passing_year ? Number(ed.passing_year) : undefined,
            grade_or_percentage: ed.grade_or_percentage.trim() || undefined,
          })),
        previous_employments: prevEmps
          .filter((pe) => pe.company_name.trim())
          .map((pe) => ({
            company_name: pe.company_name.trim(),
            designation: pe.designation.trim() || undefined,
            start_date: pe.start_date || undefined,
            end_date: pe.end_date || undefined,
            last_ctc: pe.last_ctc ? Number(pe.last_ctc) : undefined,
          })),
        send_invite: sendInvite,
      };
      if (basic && ctcAnnual) {
        payload.compensation = {
          basic_salary: Number(basic),
          hra: Number(hra || 0),
          special_allowance: Number(special || 0),
          ctc_annual: Number(ctcAnnual),
        };
      }

      const created = await hrEmployeesApi.create(payload);

      const docsToUpload: StagedDoc[] = [
        ...(photoFile ? [{ docType: 'PHOTO', title: 'Passport Photograph', file: photoFile }] : []),
        ...stagedDocs,
      ];
      const docWarnings: string[] = [];
      for (const doc of docsToUpload) {
        try {
          const fd = new FormData();
          fd.append('doc_type', doc.docType);
          fd.append('title', doc.title);
          fd.append('file', doc.file);
          await hrEmployeesApi.uploadDocument(created.id, fd);
        } catch (docErr) {
          docWarnings.push(`${doc.title}: ${docErr instanceof ApiError ? docErr.message : 'upload failed'}`);
        }
      }

      const notice = created.invitation
        ? `Employee ${created.employee_code} created. Invitation #${created.invitation.id} (${created.invitation.delivery_mode}: ${created.invitation.email_status}) to ${created.invitation.delivery_email}.`
        : `Employee ${created.employee_code} created cleanly.`;
      onCreated(notice);

      if (created.invitation?.dev_activation_url || docWarnings.length > 0) {
        setCreatedResult({
          employee_code: created.employee_code,
          invitation: created.invitation,
          docWarnings,
        });
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create employee.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <form onSubmit={submit} className="relative w-full max-w-4xl bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop overflow-hidden">
        <div className="px-6 py-4 border-b border-border dark:border-gray-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">Add Employee — Complete Onboarding ({step}/6)</h3>
            <p className="text-xs text-muted">Capture KYC, banking, education, employment history, statutory declarations & org details.</p>
          </div>
          <button type="button" onClick={onClose} className="text-muted"><X size={18} /></button>
        </div>

        <div className="px-6 pt-3 border-b border-border dark:border-gray-800 flex items-center gap-1 overflow-x-auto bg-gray-50/60 dark:bg-gray-950/30">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                step === s.id
                  ? 'border-brand-500 text-brand-600 dark:text-brand-200'
                  : 'border-transparent text-muted hover:text-primary dark:hover:text-gray-200'
              }`}
            >
              {s.id}. {s.label}
            </button>
          ))}
        </div>

        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-700/20 px-3 py-2 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
              <AlertCircle size={15} /> <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormInput label="First Name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                <FormInput label="Last Name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
                <FormInput label="Full Legal Name" placeholder="As per PAN/Passport" value={legalName} onChange={(e) => setLegalName(e.target.value)} />
                <FormInput label="Date of Birth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
                <FormSelect label="Gender" value={gender} onChange={(e) => setGender(e.target.value as typeof gender)} options={[
                  { label: 'Undisclosed', value: 'UNDISCLOSED' }, { label: 'Male', value: 'MALE' }, { label: 'Female', value: 'FEMALE' }, { label: 'Other', value: 'OTHER' },
                ]} />
                <FormInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                <FormInput label="Personal Email" type="email" value={personalEmail} onChange={(e) => setPersonalEmail(e.target.value)} />
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Passport Photograph (PNG/JPG)</label>
                  <input type="file" accept="image/png,image/jpeg" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} className="text-xs" />
                </div>
              </div>

              <div className="border-t border-border dark:border-gray-800 pt-3 space-y-3">
                <p className="text-xs font-semibold text-muted uppercase">Current Address</p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2"><FormInput label="Address Line" value={addrLine} onChange={(e) => setAddrLine(e.target.value)} /></div>
                  <FormInput label="City" value={city} onChange={(e) => setCity(e.target.value)} />
                  <FormInput label="State" value={stateName} onChange={(e) => setStateName(e.target.value)} />
                  <FormInput label="Postal Code" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={sameAddress} onChange={(e) => setSameAddress(e.target.checked)} />
                  Permanent address is same as current address
                </label>
                {!sameAddress && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2"><FormInput label="Permanent Address" value={permAddrLine} onChange={(e) => setPermAddrLine(e.target.value)} /></div>
                    <FormInput label="City" value={permCity} onChange={(e) => setPermCity(e.target.value)} />
                    <FormInput label="State" value={permState} onChange={(e) => setPermState(e.target.value)} />
                    <FormInput label="Postal Code" value={permPostal} onChange={(e) => setPermPostal(e.target.value)} />
                  </div>
                )}
              </div>

              <div className="border-t border-border dark:border-gray-800 pt-3">
                <p className="text-xs font-semibold text-muted uppercase mb-2">Emergency Contact</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormInput label="Contact Name" value={emgName} onChange={(e) => setEmgName(e.target.value)} />
                  <FormInput label="Relationship" placeholder="Spouse / Parent" value={emgRel} onChange={(e) => setEmgRel(e.target.value)} />
                  <FormInput label="Phone Number" value={emgPhone} onChange={(e) => setEmgPhone(e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-lg bg-brand-50/70 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 px-3 py-2 flex items-center gap-2 text-xs text-brand-800 dark:text-brand-200">
                <Lock size={14} /> PAN, Aadhaar & alternative IDs are AES-256-GCM encrypted before storage.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormInput label="PAN Number" maxLength={10} value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="Aadhaar Number" maxLength={16} value={aadhaar} onChange={(e) => setAadhaar(e.target.value)} className="font-mono" />
                <FormSelect label="Tax Regime" value={taxRegime} onChange={(e) => setTaxRegime(e.target.value as 'NEW' | 'OLD')} options={[{ label: 'New Regime', value: 'NEW' }, { label: 'Old Regime', value: 'OLD' }]} />
                <FormSelect label="Alternative ID Type" value={altIdType} onChange={(e) => setAltIdType(e.target.value)} options={[
                  { label: 'Passport', value: 'PASSPORT' }, { label: 'Voter ID', value: 'VOTER_ID' }, { label: 'Driving Licence', value: 'DRIVING_LICENCE' },
                ]} />
                <FormInput label="Alternative ID No." value={altIdNo} onChange={(e) => setAltIdNo(e.target.value)} className="font-mono" />
                <FormInput label="80C Declaration (INR)" type="number" min={0} value={tax80C} onChange={(e) => setTax80C(e.target.value)} />
                <FormInput label="Monthly Rent / HRA Decl." type="number" min={0} value={invHra} onChange={(e) => setInvHra(e.target.value)} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border dark:border-gray-800 text-xs">
                <div>
                  <label className="block font-medium mb-1">Upload PAN Card</label>
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('PAN_CARD', 'PAN Card', e.target.files?.[0] ?? null)} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Upload Aadhaar Card</label>
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('AADHAAR_CARD', 'Aadhaar Card', e.target.files?.[0] ?? null)} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Upload Alt ID</label>
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('ALT_ID', `${altIdType} Copy`, e.target.files?.[0] ?? null)} />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormInput label="Account Holder Name" value={accHolder} onChange={(e) => setAccHolder(e.target.value)} />
                <FormInput label="Bank Name" value={bankName} onChange={(e) => setBankName(e.target.value)} />
                <FormInput label="Bank Account Number" value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} className="font-mono" />
                <FormInput label="IFSC Code" value={ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="UAN (Universal Account No.)" value={uan} onChange={(e) => setUan(e.target.value)} className="font-mono" />
                <FormInput label="Previous PF Member ID" value={prevPf} onChange={(e) => setPrevPf(e.target.value)} className="font-mono" />
              </div>
              <div className="text-xs pt-2 border-t border-border dark:border-gray-800">
                <label className="block font-medium mb-1">Cancelled Cheque / Passbook Copy</label>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('CANCELLED_CHEQUE', 'Cancelled Cheque / Passbook', e.target.files?.[0] ?? null)} />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase text-muted">Education History</p>
                  <Button size="sm" variant="outline" onClick={() => setEducations((p) => [...p, { qualification: '', institution: '', board_or_university: '', passing_year: '', grade_or_percentage: '' }])} leftIcon={<Plus size={12} />}>
                    Add Education
                  </Button>
                </div>
                {educations.map((ed, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end border border-border dark:border-gray-800 rounded-lg p-2.5">
                    <FormInput label="Qualification" value={ed.qualification} onChange={(e) => setEducations((p) => p.map((r, i) => (i === idx ? { ...r, qualification: e.target.value } : r)))} />
                    <FormInput label="Institution" value={ed.institution} onChange={(e) => setEducations((p) => p.map((r, i) => (i === idx ? { ...r, institution: e.target.value } : r)))} />
                    <FormInput label="University" value={ed.board_or_university} onChange={(e) => setEducations((p) => p.map((r, i) => (i === idx ? { ...r, board_or_university: e.target.value } : r)))} />
                    <FormInput label="Year" type="number" value={ed.passing_year} onChange={(e) => setEducations((p) => p.map((r, i) => (i === idx ? { ...r, passing_year: e.target.value } : r)))} />
                    <FormInput label="Grade / %" value={ed.grade_or_percentage} onChange={(e) => setEducations((p) => p.map((r, i) => (i === idx ? { ...r, grade_or_percentage: e.target.value } : r)))} />
                    <Button size="sm" variant="ghost" onClick={() => setEducations((p) => p.filter((_, i) => i !== idx))}><Trash2 size={14} className="text-error" /></Button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-border dark:border-gray-800 pt-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase text-muted">Previous Employment</p>
                  <Button size="sm" variant="outline" onClick={() => setPrevEmps((p) => [...p, { company_name: '', designation: '', start_date: '', end_date: '', last_ctc: '' }])} leftIcon={<Plus size={12} />}>
                    Add Employer
                  </Button>
                </div>
                {prevEmps.map((pe, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end border border-border dark:border-gray-800 rounded-lg p-2.5">
                    <FormInput label="Company" value={pe.company_name} onChange={(e) => setPrevEmps((p) => p.map((r, i) => (i === idx ? { ...r, company_name: e.target.value } : r)))} />
                    <FormInput label="Designation" value={pe.designation} onChange={(e) => setPrevEmps((p) => p.map((r, i) => (i === idx ? { ...r, designation: e.target.value } : r)))} />
                    <FormInput label="Start Date" type="date" value={pe.start_date} onChange={(e) => setPrevEmps((p) => p.map((r, i) => (i === idx ? { ...r, start_date: e.target.value } : r)))} />
                    <FormInput label="End Date" type="date" value={pe.end_date} onChange={(e) => setPrevEmps((p) => p.map((r, i) => (i === idx ? { ...r, end_date: e.target.value } : r)))} />
                    <FormInput label="Last CTC" type="number" value={pe.last_ctc} onChange={(e) => setPrevEmps((p) => p.map((r, i) => (i === idx ? { ...r, last_ctc: e.target.value } : r)))} />
                    <Button size="sm" variant="ghost" onClick={() => setPrevEmps((p) => p.filter((_, i) => i !== idx))}><Trash2 size={14} className="text-error" /></Button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-border dark:border-gray-800 text-xs">
                <div><label className="block font-medium mb-1">Marksheet / Degree</label><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('EDUCATION_CERTIFICATE', 'Education Certificate', e.target.files?.[0] ?? null)} /></div>
                <div><label className="block font-medium mb-1">Relieving / Exp Letter</label><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('EXPERIENCE_LETTER', 'Experience / Relieving Letter', e.target.files?.[0] ?? null)} /></div>
                <div><label className="block font-medium mb-1">Last 3 Salary Slips</label><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('SALARY_SLIPS', 'Last 3 Salary Slips', e.target.files?.[0] ?? null)} /></div>
                <div><label className="block font-medium mb-1">Form 16 / Tax Doc</label><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('FORM_16', 'Form 16 / Tax Doc', e.target.files?.[0] ?? null)} /></div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2">
                  <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={epfApp} onChange={(e) => setEpfApp(e.target.checked)} /> EPF / PF Applicable</label>
                  {epfApp && (
                    <>
                      <label className="flex items-center gap-2"><input type="checkbox" checked={form11Done} onChange={(e) => setForm11Done(e.target.checked)} /> Form 11 Submitted</label>
                      <FormInput label="PF Nominee Name" value={epfNominee} onChange={(e) => setEpfNominee(e.target.value)} />
                    </>
                  )}
                </div>
                <div className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2">
                  <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={esicApp} onChange={(e) => setEsicApp(e.target.checked)} /> ESIC Applicable</label>
                  {esicApp && (
                    <>
                      <FormInput label="ESIC IP Number" value={esicNo} onChange={(e) => setEsicNo(e.target.value)} />
                      <label className="flex items-center gap-2"><input type="checkbox" checked={form1Done} onChange={(e) => setForm1Done(e.target.checked)} /> ESIC Form 1 Submitted</label>
                    </>
                  )}
                </div>
                <div className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2">
                  <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={gratApp} onChange={(e) => setGratApp(e.target.checked)} /> Gratuity Applicable</label>
                  {gratApp && <FormInput label="Gratuity Nominee (Form F)" value={gratNominee} onChange={(e) => setGratNominee(e.target.value)} />}
                </div>
                <div className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2">
                  <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={ptApp} onChange={(e) => setPtApp(e.target.checked)} /> Professional Tax Applicable</label>
                  {ptApp && <FormInput label="PT State" value={ptState} onChange={(e) => setPtState(e.target.value)} />}
                </div>
              </div>

              <div className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2">
                <p className="font-semibold uppercase text-muted">Compliance Consents & Acknowledgements</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={bgvConsent} onChange={(e) => setBgvConsent(e.target.checked)} /> Background Verification (BGV) Consent</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={privacyConsent} onChange={(e) => setPrivacyConsent(e.target.checked)} /> Data Privacy Consent</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={offerSigned} onChange={(e) => setOfferSigned(e.target.checked)} /> Signed Offer / Appointment Letter</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={ndaAck} onChange={(e) => setNdaAck(e.target.checked)} /> NDA Acknowledged</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={cocAck} onChange={(e) => setCocAck(e.target.checked)} /> Code of Conduct Acknowledged</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={poshAck} onChange={(e) => setPoshAck(e.target.checked)} /> POSH Policy Acknowledged</label>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <div><label className="block font-medium mb-1">PF Form 11 / Statutory Doc</label><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('PF_FORM_11', 'PF Form 11', e.target.files?.[0] ?? null)} /></div>
                <div><label className="block font-medium mb-1">Signed Offer / NDA</label><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => stageFile('SIGNED_OFFER_LETTER', 'Signed Offer Letter', e.target.files?.[0] ?? null)} /></div>
              </div>
            </div>
          )}

          {step === 6 && createdResult && (
            <div className="rounded-lg border border-success-200 bg-success-50 dark:bg-success-900/20 p-4 space-y-3 text-xs">
              <div className="font-semibold text-sm text-success-800 dark:text-success-200">
                Employee {createdResult.employee_code} created successfully
              </div>
              {createdResult.invitation && (
                <div className="space-y-2 text-primary dark:text-gray-200">
                  <p>
                    Portal Invitation #{createdResult.invitation.id} ·{' '}
                    <span className="font-mono">{createdResult.invitation.delivery_email}</span> ·{' '}
                    <span className="font-semibold">
                      {createdResult.invitation.delivery_mode} ({createdResult.invitation.email_status})
                    </span>
                  </p>
                  {createdResult.invitation.dev_activation_url && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-3 space-y-2">
                      <p className="font-medium text-amber-900 dark:text-amber-200">
                        DEV_LOG mode active (SMTP_HOST not configured — no external email sent). Copy this single-use password setup & activation link for the employee:
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={createdResult.invitation.dev_activation_url}
                          className="flex-1 rounded border border-border bg-white dark:bg-gray-900 px-2.5 py-1.5 font-mono text-[11px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void navigator.clipboard?.writeText(createdResult.invitation?.dev_activation_url ?? '');
                            setCopiedUrl(true);
                          }}
                        >
                          {copiedUrl ? 'Copied' : 'Copy Link'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {createdResult.docWarnings.length > 0 && (
                <div className="rounded border border-amber-300 bg-amber-50 p-2 text-amber-900">
                  Employee saved, but some document uploads failed (re-upload in Profile Drawer):
                  <ul className="list-disc pl-4 mt-1">
                    {createdResult.docWarnings.map((w) => <li key={w}>{w}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          {step === 6 && !createdResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormInput label="Employee Code" placeholder="Auto if blank" value={empCode} onChange={(e) => setEmpCode(e.target.value)} />
                <FormInput label="Work Email" type="email" required value={workEmail} onChange={(e) => setWorkEmail(e.target.value)} />
                <FormInput label="Date of Joining" type="date" required value={doj} onChange={(e) => setDoj(e.target.value)} />
                <FormSelect label="Department" placeholder="Select department" value={deptId} onChange={(e) => setDeptId(e.target.value)} options={departments.map((d) => ({ label: d.name, value: String(d.id) }))} />
                <FormSelect label="Designation" placeholder="Select designation" value={desgId} onChange={(e) => setDesgId(e.target.value)} options={designations.map((g) => ({ label: `${g.title} (L${g.grade_level})`, value: String(g.id) }))} />
                <FormSelect label="Reporting Manager" placeholder="None" value={managerId} onChange={(e) => setManagerId(e.target.value)} options={managers.map((m) => ({ label: `${m.first_name} ${m.last_name} (${m.employee_code})`, value: String(m.id) }))} />
                <FormSelect label="Employment Type" value={empType} onChange={(e) => setEmpType(e.target.value)} options={[
                  { label: 'Full Time', value: 'FULL_TIME' }, { label: 'Part Time', value: 'PART_TIME' }, { label: 'Contract', value: 'CONTRACT' }, { label: 'Intern', value: 'INTERN' },
                ]} />
                <FormInput label="Work Location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Bengaluru / Remote" />
                <FormInput label="Shift" value={shiftName} onChange={(e) => setShiftName(e.target.value)} />
                <FormInput label="Notice Period (days)" type="number" min={0} max={365} value={noticeDays} onChange={(e) => setNoticeDays(e.target.value)} />
              </div>

              <div className="pt-3 border-t border-border dark:border-gray-800">
                <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Initial Compensation (Optional)</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <FormInput label="Basic / mo" type="number" min={0} value={basic} onChange={(e) => setBasic(e.target.value)} />
                  <FormInput label="HRA / mo" type="number" min={0} value={hra} onChange={(e) => setHra(e.target.value)} />
                  <FormInput label="Special / mo" type="number" min={0} value={special} onChange={(e) => setSpecial(e.target.value)} />
                  <FormInput label="Annual CTC" type="number" min={0} value={ctcAnnual} onChange={(e) => setCtcAnnual(e.target.value)} />
                </div>
              </div>

              {stagedDocs.length > 0 && (
                <div className="rounded-lg border border-border dark:border-gray-800 p-2.5 text-xs flex items-center gap-2 text-muted">
                  <Upload size={13} /> Ready to upload {stagedDocs.length + (photoFile ? 1 : 0)} attached document(s) upon creation.
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-primary dark:text-gray-200 cursor-pointer">
                <input type="checkbox" checked={sendInvite} onChange={(e) => setSendInvite(e.target.checked)} className="rounded border-border" />
                Send employee portal invitation email automatically on creation
              </label>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border dark:border-gray-800 flex items-center justify-between">
          {!createdResult && step > 1 ? (
            <Button type="button" variant="outline" onClick={() => setStep((s) => (s - 1) as typeof step)} leftIcon={<ArrowLeft size={14} />}>
              Back
            </Button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            {createdResult ? (
              <Button type="button" onClick={onClose}>Done</Button>
            ) : (
              <>
                {step < 6 && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      if (step === 1 && (!firstName.trim() || !lastName.trim())) {
                        setError('First name and last name are required.');
                        return;
                      }
                      setError(null);
                      setStep((s) => (s + 1) as typeof step);
                    }}
                    rightIcon={<ArrowRight size={14} />}
                  >
                    Next
                  </Button>
                )}
                <Button type="submit" isLoading={busy}>Create Employee</Button>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
