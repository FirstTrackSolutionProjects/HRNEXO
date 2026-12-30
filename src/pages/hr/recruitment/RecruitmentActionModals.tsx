import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Calendar, Info, X } from 'lucide-react';
import { Button, FormInput, FormSelect } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrRecruitmentApi } from '@/lib/hrApi';
import type { DepartmentRow, DesignationRow, EmployeeRow, JobRequisitionRow } from '@/types/hr';

export type RecActionKind = 'addCandidate' | 'testLink' | 'testResult' | 'interview' | 'feedback' | 'offer' | 'reject' | 'convert' | null;

interface RecruitmentActionModalsProps {
  kind: RecActionKind;
  candidateId: number | null;
  candidateName?: string;
  candidateEmail?: string;
  latestTestId?: number | null;
  latestInterviewId?: number | null;
  jobs: JobRequisitionRow[];
  employees: EmployeeRow[];
  departments?: DepartmentRow[];
  designations?: DesignationRow[];
  onClose: () => void;
  onSuccess: (notice?: string) => void;
}

export function RecruitmentActionModals({
  kind,
  candidateId,
  candidateName,
  candidateEmail,
  latestTestId,
  latestInterviewId,
  jobs,
  employees,
  departments = [],
  designations = [],
  onClose,
  onSuccess,
}: RecruitmentActionModalsProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add Candidate
  const [jobId, setJobId] = useState(String(jobs.find((j) => j.status === 'OPEN')?.id ?? ''));
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('DIRECT');
  const [skills, setSkills] = useState('');
  const [totalExp, setTotalExp] = useState('');
  const [currentCompany, setCurrentCompany] = useState('');
  const [currentDesignation, setCurrentDesignation] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [noticeDays, setNoticeDays] = useState('');
  const [candRemarks, setCandRemarks] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  // Test Link
  const [testName, setTestName] = useState('Technical Assessment');
  const [provider, setProvider] = useState('HackerRank');
  const [testLink, setTestLink] = useState('');
  const [testDuration, setTestDuration] = useState('');
  const [testInstructions, setTestInstructions] = useState('');

  // Test Result
  const [score, setScore] = useState('');
  const [maxScore, setMaxScore] = useState('100');
  const [passingScore, setPassingScore] = useState('');
  const [resultStatus, setResultStatus] = useState('PASSED');
  const [testRemarks, setTestRemarks] = useState('');

  // Interview
  const [roundName, setRoundName] = useState('Technical Round 1');
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [mode, setMode] = useState('MEET');
  const [meetLink, setMeetLink] = useState('');
  const [intLocation, setIntLocation] = useState('');
  const [intInstructions, setIntInstructions] = useState('');
  const [panelIds, setPanelIds] = useState<number[]>([]);

  // Feedback
  const [techScore, setTechScore] = useState('4');
  const [commScore, setCommScore] = useState('4');
  const [probScore, setProbScore] = useState('4');
  const [cultScore, setCultScore] = useState('4');
  const [rating, setRating] = useState('4');
  const [rec, setRec] = useState('HIRE');
  const [passFail, setPassFail] = useState<'PASS' | 'FAIL'>('PASS');
  const [strengths, setStrengths] = useState('');
  const [concerns, setConcerns] = useState('');
  const [fbComments, setFbComments] = useState('');

  // Offer
  const [offeredCtc, setOfferedCtc] = useState('');
  const [basicSalary, setBasicSalary] = useState('');
  const [hra, setHra] = useState('');
  const [specialAllow, setSpecialAllow] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [offerDeptId, setOfferDeptId] = useState('');
  const [offerDesgId, setOfferDesgId] = useState('');
  const [offerManagerId, setOfferManagerId] = useState('');
  const [offerRemarks, setOfferRemarks] = useState('');
  const [saveAsDraft, setSaveAsDraft] = useState(false);

  // Reject
  const [rejectReason, setRejectReason] = useState('');

  // Convert
  const [empCode, setEmpCode] = useState('');
  const [workEmail, setWorkEmail] = useState(candidateEmail ?? '');
  const [convDeptId, setConvDeptId] = useState('');
  const [convDesgId, setConvDesgId] = useState('');
  const [convManagerId, setConvManagerId] = useState('');
  const [workLocation, setWorkLocation] = useState('');

  useEffect(() => {
    setError(null);
    if (kind === 'addCandidate') {
      const openJob = jobs.find((j) => j.status === 'OPEN');
      if (openJob && (!jobId || !jobs.some((j) => String(j.id) === jobId && j.status === 'OPEN'))) {
        setJobId(String(openJob.id));
      }
    }
    if (kind === 'convert') {
      setWorkEmail(candidateEmail ?? '');
    }
  }, [kind, candidateEmail, jobs, jobId]);

  if (!kind) return null;

  const togglePanelist = (id: number) => {
    setPanelIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCtcBlur = () => {
    const ctc = Number(offeredCtc);
    if (ctc > 0 && !basicSalary && !hra && !specialAllow) {
      setBasicSalary(String(Math.round(ctc * 0.5)));
      setHra(String(Math.round(ctc * 0.2)));
      setSpecialAllow(String(Math.round(ctc * 0.3)));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    let notice: string | undefined;
    try {
      if (kind === 'addCandidate') {
        const fd = new FormData();
        fd.append('full_name', fullName.trim());
        fd.append('email', email.trim().toLowerCase());
        if (phone.trim()) fd.append('phone', phone.trim());
        fd.append('source', source);
        if (skills.trim()) fd.append('skills', skills.trim());
        if (totalExp) fd.append('total_experience_years', totalExp);
        if (currentCompany.trim()) fd.append('current_company', currentCompany.trim());
        if (currentDesignation.trim()) fd.append('current_designation', currentDesignation.trim());
        if (expectedCtc) fd.append('expected_ctc', expectedCtc);
        if (noticeDays) fd.append('notice_period_days', noticeDays);
        if (candRemarks.trim()) fd.append('remarks', candRemarks.trim());
        if (resumeFile) fd.append('resume', resumeFile);
        const created = await hrRecruitmentApi.addCandidate(Number(jobId), fd);
        if (created.duplicate_other_jobs && created.duplicate_other_jobs.length > 0) {
          const refs = created.duplicate_other_jobs.map((d) => `${d.job_code} (${d.stage})`).join(', ');
          notice = `Candidate created. Note: same email/phone also exists on requisition(s): ${refs}.`;
        }
        setFullName('');
        setEmail('');
        setPhone('');
        setSkills('');
        setTotalExp('');
        setCurrentCompany('');
        setCurrentDesignation('');
        setExpectedCtc('');
        setNoticeDays('');
        setCandRemarks('');
        setResumeFile(null);
      } else if (kind === 'testLink' && candidateId) {
        await hrRecruitmentApi.sendTestLink(candidateId, {
          test_name: testName,
          provider,
          test_link: testLink,
          duration_minutes: testDuration ? Number(testDuration) : undefined,
          instructions: testInstructions.trim() || undefined,
        });
      } else if (kind === 'testResult' && candidateId && latestTestId) {
        await hrRecruitmentApi.logTestResult(candidateId, {
          test_id: latestTestId,
          score: score ? Number(score) : undefined,
          max_score: maxScore ? Number(maxScore) : undefined,
          passing_score: passingScore ? Number(passingScore) : undefined,
          result_status: resultStatus,
          remarks: testRemarks.trim() || undefined,
        });
      } else if (kind === 'interview' && candidateId) {
        await hrRecruitmentApi.scheduleInterview(candidateId, {
          round_name: roundName,
          scheduled_start: new Date(startLocal).toISOString(),
          scheduled_end: new Date(endLocal).toISOString(),
          interview_mode: mode,
          meeting_link: meetLink || undefined,
          location: intLocation.trim() || undefined,
          instructions: intInstructions.trim() || undefined,
          panelist_employee_ids: panelIds,
        });
      } else if (kind === 'feedback' && latestInterviewId) {
        await hrRecruitmentApi.submitFeedback(latestInterviewId, {
          technical_rating: Number(techScore),
          communication_rating: Number(commScore),
          problem_solving_rating: Number(probScore),
          culture_fit_rating: Number(cultScore),
          overall_rating: Number(rating),
          recommendation: rec,
          pass_fail: passFail,
          strengths: strengths || undefined,
          concerns: concerns || undefined,
          comments: fbComments.trim() || undefined,
        });
      } else if (kind === 'offer' && candidateId) {
        const structure =
          basicSalary || hra || specialAllow
            ? {
                basic_salary: Number(basicSalary || 0),
                hra: Number(hra || 0),
                special_allowance: Number(specialAllow || 0),
              }
            : undefined;
        await hrRecruitmentApi.createOffer(candidateId, {
          offered_ctc: Number(offeredCtc),
          salary_structure_json: structure,
          joining_date: joiningDate,
          expiry_date: expiryDate || undefined,
          department_id: offerDeptId ? Number(offerDeptId) : undefined,
          designation_id: offerDesgId ? Number(offerDesgId) : undefined,
          reporting_manager_id: offerManagerId ? Number(offerManagerId) : undefined,
          remarks: offerRemarks.trim() || undefined,
          save_as_draft: saveAsDraft,
        });
      } else if (kind === 'reject' && candidateId) {
        await hrRecruitmentApi.rejectCandidate(candidateId, rejectReason.trim());
      } else if (kind === 'convert' && candidateId) {
        const res = await hrRecruitmentApi.convertToEmployee(candidateId, {
          employee_code: empCode.trim() || undefined,
          work_email: workEmail.trim() || undefined,
          department_id: convDeptId ? Number(convDeptId) : undefined,
          designation_id: convDesgId ? Number(convDesgId) : undefined,
          reporting_manager_id: convManagerId ? Number(convManagerId) : undefined,
          work_location: workLocation.trim() || undefined,
          send_invite: true,
        });
        notice = res.dev_activation_url
          ? `Candidate converted to ${res.employee_code} (ONBOARDING). DEV_LOG activation URL: ${res.dev_activation_url}`
          : `Candidate converted atomically to ${res.employee_code} (ONBOARDING) and portal invite issued.`;
      }
      onSuccess(notice);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-xl bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold capitalize">{kind.replace(/([A-Z])/g, ' $1')}</h3>
            {candidateName && <p className="text-xs text-muted">{candidateName}</p>}
          </div>
          <button type="button" onClick={onClose} className="text-muted"><X size={18} /></button>
        </div>

        {error && (
          <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-700/20 px-3 py-2 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
            <AlertCircle size={15} /> <span>{error}</span>
          </div>
        )}

        {kind === 'addCandidate' && (
          <div className="space-y-3">
            <FormSelect
              label="Applied Job (OPEN)"
              required
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              placeholder="Select OPEN job"
              options={jobs.filter((j) => j.status === 'OPEN').map((j) => ({ label: `${j.job_code} — ${j.title}`, value: String(j.id) }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              <FormInput label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <FormInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <FormSelect
                label="Source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                options={[
                  { label: 'Direct / Manual', value: 'DIRECT' },
                  { label: 'LinkedIn', value: 'LINKEDIN' },
                  { label: 'Naukri', value: 'NAUKRI' },
                  { label: 'Company Careers Page', value: 'CAREERS_PAGE' },
                  { label: 'WhatsApp', value: 'WHATSAPP' },
                  { label: 'Referral', value: 'REFERRAL' },
                  { label: 'Job Board', value: 'JOB_BOARD' },
                  { label: 'Other', value: 'OTHER' },
                ]}
              />
              <FormInput label="Experience (years)" type="number" step="0.5" min={0} value={totalExp} onChange={(e) => setTotalExp(e.target.value)} />
              <FormInput label="Expected CTC (INR)" type="number" min={0} value={expectedCtc} onChange={(e) => setExpectedCtc(e.target.value)} />
              <FormInput label="Current Company" value={currentCompany} onChange={(e) => setCurrentCompany(e.target.value)} />
              <FormInput label="Current Designation" value={currentDesignation} onChange={(e) => setCurrentDesignation(e.target.value)} />
              <FormInput label="Notice Period (Days)" type="number" min={0} value={noticeDays} onChange={(e) => setNoticeDays(e.target.value)} />
              <FormInput label="Skills (comma-separated)" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="React, Node.js, SQL" />
            </div>
            <FormInput label="Additional Remarks" value={candRemarks} onChange={(e) => setCandRemarks(e.target.value)} />
            <div>
              <label className="block text-xs font-medium mb-1">Resume (PDF/DOCX — triggers automatic text extraction & keyword score)</label>
              <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)} className="text-xs" />
            </div>
          </div>
        )}

        {kind === 'testLink' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Test Name" required value={testName} onChange={(e) => setTestName(e.target.value)} />
              <FormInput label="Provider" value={provider} onChange={(e) => setProvider(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <FormInput label="External Test URL" type="url" required value={testLink} onChange={(e) => setTestLink(e.target.value)} placeholder="https://..." />
              </div>
              <FormInput label="Duration (mins)" type="number" min={5} value={testDuration} onChange={(e) => setTestDuration(e.target.value)} placeholder="60" />
            </div>
            <FormInput label="Instructions for Candidate" value={testInstructions} onChange={(e) => setTestInstructions(e.target.value)} placeholder="Optional guidelines & submission deadline notes" />
          </div>
        )}

        {kind === 'testResult' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <FormInput label="Score" type="number" value={score} onChange={(e) => setScore(e.target.value)} />
              <FormInput label="Max Score" type="number" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} />
              <FormInput label="Passing Score" type="number" value={passingScore} onChange={(e) => setPassingScore(e.target.value)} />
              <FormSelect label="Result" value={resultStatus} onChange={(e) => setResultStatus(e.target.value)} options={[
                { label: 'PASSED', value: 'PASSED' }, { label: 'COMPLETED', value: 'COMPLETED' }, { label: 'FAILED', value: 'FAILED' }, { label: 'NO_SHOW', value: 'NO_SHOW' }, { label: 'WAIVED', value: 'WAIVED' },
              ]} />
            </div>
            <FormInput label="Remarks" value={testRemarks} onChange={(e) => setTestRemarks(e.target.value)} />
          </div>
        )}

        {kind === 'interview' && (
          <div className="space-y-3">
            <div className="rounded-lg bg-brand-50/70 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 px-3 py-2 text-xs text-brand-800 dark:text-brand-200 flex items-center gap-2">
              <Calendar size={14} /> Automatically emails `.ics` calendar invites to candidate & panelists.
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Round Name" value={roundName} onChange={(e) => setRoundName(e.target.value)} />
              <FormSelect label="Mode" value={mode} onChange={(e) => setMode(e.target.value)} options={[
                { label: 'Google Meet', value: 'MEET' }, { label: 'Zoom', value: 'ZOOM' }, { label: 'Teams', value: 'TEAMS' }, { label: 'In Person', value: 'IN_PERSON' }, { label: 'Phone', value: 'PHONE' },
              ]} />
              <FormInput label="Start" type="datetime-local" required value={startLocal} onChange={(e) => setStartLocal(e.target.value)} />
              <FormInput label="End" type="datetime-local" required value={endLocal} onChange={(e) => setEndLocal(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Meeting Link" type="url" required={['MEET', 'ZOOM', 'TEAMS'].includes(mode)} value={meetLink} onChange={(e) => setMeetLink(e.target.value)} placeholder="https://meet.google.com/..." />
              <FormInput label="Location / Room" value={intLocation} onChange={(e) => setIntLocation(e.target.value)} placeholder="Optional" />
            </div>
            <FormInput label="Interview Instructions" value={intInstructions} onChange={(e) => setIntInstructions(e.target.value)} placeholder="Topics to evaluate, focus areas for interviewers" />
            <div>
              <p className="text-xs font-medium mb-1.5">Select Panelists (at least 1)</p>
              <div className="max-h-32 overflow-y-auto border border-border dark:border-gray-800 rounded-lg p-2 space-y-1">
                {employees.map((emp) => (
                  <label key={emp.id} className="flex items-center gap-2 text-xs cursor-pointer py-0.5">
                    <input type="checkbox" checked={panelIds.includes(emp.id)} onChange={() => togglePanelist(emp.id)} />
                    <span>{emp.first_name} {emp.last_name} ({emp.employee_code})</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {kind === 'feedback' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <FormSelect label="Tech" value={techScore} onChange={(e) => setTechScore(e.target.value)} options={['5', '4', '3', '2', '1'].map((n) => ({ label: `${n}/5`, value: n }))} />
              <FormSelect label="Comm" value={commScore} onChange={(e) => setCommScore(e.target.value)} options={['5', '4', '3', '2', '1'].map((n) => ({ label: `${n}/5`, value: n }))} />
              <FormSelect label="Problem" value={probScore} onChange={(e) => setProbScore(e.target.value)} options={['5', '4', '3', '2', '1'].map((n) => ({ label: `${n}/5`, value: n }))} />
              <FormSelect label="Culture" value={cultScore} onChange={(e) => setCultScore(e.target.value)} options={['5', '4', '3', '2', '1'].map((n) => ({ label: `${n}/5`, value: n }))} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <FormSelect label="Overall Rating (1-5)" value={rating} onChange={(e) => setRating(e.target.value)} options={['5', '4', '3', '2', '1'].map((n) => ({ label: `${n} / 5`, value: n }))} />
              <FormSelect label="Outcome" value={passFail} onChange={(e) => setPassFail(e.target.value as 'PASS' | 'FAIL')} options={[
                { label: 'PASS', value: 'PASS' }, { label: 'FAIL', value: 'FAIL' },
              ]} />
              <FormSelect label="Recommendation" value={rec} onChange={(e) => setRec(e.target.value)} options={[
                { label: 'Strong Hire', value: 'STRONG_HIRE' }, { label: 'Hire', value: 'HIRE' }, { label: 'Hold', value: 'HOLD' }, { label: 'No Hire', value: 'NO_HIRE' },
              ]} />
            </div>
            <FormInput label="Strengths" value={strengths} onChange={(e) => setStrengths(e.target.value)} />
            <FormInput label="Concerns" value={concerns} onChange={(e) => setConcerns(e.target.value)} />
            <FormInput label="Additional Comments" value={fbComments} onChange={(e) => setFbComments(e.target.value)} />
          </div>
        )}

        {kind === 'offer' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Offered Annual CTC (INR)" type="number" required min={1} value={offeredCtc} onChange={(e) => setOfferedCtc(e.target.value)} onBlur={handleCtcBlur} />
              <FormInput label="Joining Date" type="date" required value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
              <FormInput label="Basic Salary (Annual)" type="number" min={0} value={basicSalary} onChange={(e) => setBasicSalary(e.target.value)} />
              <FormInput label="HRA (Annual)" type="number" min={0} value={hra} onChange={(e) => setHra(e.target.value)} />
              <FormInput label="Special Allowance" type="number" min={0} value={specialAllow} onChange={(e) => setSpecialAllow(e.target.value)} />
              <FormInput label="Offer Validity Date" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
              <FormSelect label="Department" placeholder="Keep requisition dept" value={offerDeptId} onChange={(e) => setOfferDeptId(e.target.value)} options={departments.map((d) => ({ label: d.name, value: String(d.id) }))} />
              <FormSelect label="Designation" placeholder="Keep requisition role" value={offerDesgId} onChange={(e) => setOfferDesgId(e.target.value)} options={designations.map((g) => ({ label: g.title, value: String(g.id) }))} />
              <FormSelect label="Reporting Manager" placeholder="Optional" value={offerManagerId} onChange={(e) => setOfferManagerId(e.target.value)} options={employees.map((e) => ({ label: `${e.first_name} ${e.last_name}`, value: String(e.id) }))} />
              <FormInput label="Offer Remarks" value={offerRemarks} onChange={(e) => setOfferRemarks(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-xs text-primary dark:text-gray-200 cursor-pointer">
              <input type="checkbox" checked={saveAsDraft} onChange={(e) => setSaveAsDraft(e.target.checked)} />
              Save as DRAFT (do not submit for approval yet)
            </label>
          </div>
        )}

        {kind === 'reject' && (
          <FormInput label="Rejection Reason (emails candidate)" required value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
        )}

        {kind === 'convert' && (
          <div className="space-y-3">
            <div className="rounded-lg bg-brand-50/70 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 px-3 py-2 text-xs text-brand-800 dark:text-brand-200 flex items-start gap-2">
              <Info size={14} className="shrink-0 mt-0.5" />
              <span>
                Executes an atomic conversion: creates employee in ONBOARDING status, copies resume & accepted CTC structure, increments requisition filled counter, updates stage to HIRED, and emails a secure portal invite link.
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormInput label="Employee Code" placeholder="Auto if blank" value={empCode} onChange={(e) => setEmpCode(e.target.value)} />
              <FormInput label="Work Email" type="email" value={workEmail} onChange={(e) => setWorkEmail(e.target.value)} placeholder={candidateEmail} />
              <FormSelect label="Department" placeholder="From offer" value={convDeptId} onChange={(e) => setConvDeptId(e.target.value)} options={departments.map((d) => ({ label: d.name, value: String(d.id) }))} />
              <FormSelect label="Designation" placeholder="From offer" value={convDesgId} onChange={(e) => setConvDesgId(e.target.value)} options={designations.map((g) => ({ label: g.title, value: String(g.id) }))} />
              <FormSelect label="Reporting Manager" placeholder="From offer / None" value={convManagerId} onChange={(e) => setConvManagerId(e.target.value)} options={employees.map((e) => ({ label: `${e.first_name} ${e.last_name}`, value: String(e.id) }))} />
              <FormInput label="Work Location" value={workLocation} onChange={(e) => setWorkLocation(e.target.value)} />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={kind === 'reject' ? 'danger' : 'secondary'} isLoading={busy}>
            {kind === 'convert' ? 'Confirm & Convert to Employee' : 'Submit'}
          </Button>
        </div>
      </form>
    </div>
  );
}
