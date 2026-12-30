import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button, Card, EmptyState, FormInput, FormSelect, Skeleton, StatusBadge } from '@/components/ui';
import { ApiError, publicApplyApi } from '@/lib/api';
import type { PublicApplyPortalResponse } from '@/types';
import { formatDate } from '@/utils/format';

const VALID_SOURCES = new Set(['LINKEDIN', 'NAUKRI', 'CAREERS_PAGE', 'WHATSAPP', 'REFERRAL', 'OTHER']);

function closureHeadline(reason: PublicApplyPortalResponse['job']['closed_reason']): {
  title: string;
  description: string;
} {
  if (reason === 'LIMIT_REACHED') {
    return {
      title: 'Applications are currently closed',
      description: 'This position has reached its maximum application capacity. Please check back later or contact the hiring team.',
    };
  }
  if (reason === 'DEADLINE_PASSED') {
    return {
      title: 'Applications are currently closed',
      description: 'The application deadline for this role has passed.',
    };
  }
  if (reason === 'PAUSED') {
    return {
      title: 'Applications are currently paused',
      description: 'The hiring team has temporarily paused accepting new submissions for this role.',
    };
  }
  return {
    title: 'Applications are currently closed',
    description: 'This opening is no longer accepting new applications.',
  };
}

export function JobApplyPortalPage() {
  const { token = '' } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const careersSlug = searchParams.get('careers');
  const rawSource = (searchParams.get('source') || '').toUpperCase();
  const initialSource = VALID_SOURCES.has(rawSource) ? rawSource : careersSlug ? 'CAREERS_PAGE' : 'OTHER';

  const [portal, setPortal] = useState<PublicApplyPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1: Email OTP Verification
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);

  // Step 2: Application Form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [totalExp, setTotalExp] = useState('');
  const [relevantExp, setRelevantExp] = useState('');
  const [currentCtc, setCurrentCtc] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [noticeDays, setNoticeDays] = useState('');
  const [qualification, setQualification] = useState('');
  const [college, setCollege] = useState('');
  const [skills, setSkills] = useState('');
  const [currentCompany, setCurrentCompany] = useState('');
  const [currentDesignation, setCurrentDesignation] = useState('');
  const [source, setSource] = useState(initialSource);
  const [coverLetter, setCoverLetter] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    application_id: number;
    application_ref: string;
    job_code: string;
    job_title: string;
  } | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const load = useCallback(async () => {
    if (!token) {
      setPortal(null);
      setErrorMsg('Missing job application link token.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await publicApplyApi.getJob(token);
      setPortal(res);
    } catch (err) {
      setPortal(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to load this application link right now.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setOtpBusy(true);
    setOtpError(null);
    setDevOtpHint(null);
    try {
      const res = await publicApplyApi.sendOtp(token, email.trim().toLowerCase());
      setOtpSent(true);
      if (res.dev_otp) setDevOtpHint(res.dev_otp);
    } catch (err) {
      setOtpError(err instanceof ApiError ? err.message : 'Unable to send verification code.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim()) return;
    setOtpBusy(true);
    setOtpError(null);
    try {
      const res = await publicApplyApi.verifyOtp(token, email.trim().toLowerCase(), otpCode.trim());
      setVerificationToken(res.verification_token);
    } catch (err) {
      setOtpError(err instanceof ApiError ? err.message : 'Invalid verification code.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!verificationToken) {
      setSubmitError('Please verify your email address with OTP before submitting.');
      return;
    }
    if (!consent) {
      setSubmitError('Please confirm consent to process your application.');
      return;
    }
    if (resumeFile && resumeFile.size > 5 * 1024 * 1024) {
      setSubmitError('Resume file must be 5 MB or smaller.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const fd = new FormData();
      fd.append('verification_token', verificationToken);
      fd.append('consent_accepted', 'true');
      fd.append('full_name', fullName.trim());
      fd.append('email', email.trim().toLowerCase());
      fd.append('phone', phone.trim());
      fd.append('source', source);
      if (currentLocation.trim()) fd.append('current_location', currentLocation.trim());
      if (totalExp) fd.append('total_experience_years', totalExp);
      if (relevantExp) fd.append('relevant_experience_years', relevantExp);
      if (currentCtc) fd.append('current_ctc', currentCtc);
      if (expectedCtc) fd.append('expected_ctc', expectedCtc);
      if (noticeDays) fd.append('notice_period_days', noticeDays);
      if (qualification.trim()) fd.append('highest_qualification', qualification.trim());
      if (college.trim()) fd.append('college_university', college.trim());
      if (skills.trim()) fd.append('skills', skills.trim());
      if (currentCompany.trim()) fd.append('current_company', currentCompany.trim());
      if (currentDesignation.trim()) fd.append('current_designation', currentDesignation.trim());
      if (coverLetter.trim()) fd.append('cover_letter', coverLetter.trim());
      if (resumeFile) fd.append('resume', resumeFile);

      const res = await publicApplyApi.submit(token, fd);
      setReceipt(res);
      await load();
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas dark:bg-gray-950 p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          <Skeleton className="h-32 w-full" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !portal) {
    return (
      <div className="min-h-screen bg-canvas dark:bg-gray-950 flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center space-y-4">
          <EmptyState
            icon={<Briefcase size={24} />}
            title="Job Application Link Unavailable"
            description={errorMsg ?? 'This application link is invalid or no longer active.'}
          />
          <div className="flex items-center justify-center gap-3">
            <Button size="sm" variant="outline" onClick={load} leftIcon={<RefreshCw size={13} />}>
              Retry
            </Button>
            {careersSlug && (
              <Link to={`/careers/${careersSlug}`} className="text-xs font-medium text-brand-600 dark:text-brand-300 hover:underline">
                View Open Roles
              </Link>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const { company, job } = portal;
  const closedInfo = closureHeadline(job.closed_reason);

  return (
    <div className="min-h-screen bg-canvas dark:bg-gray-950 text-primary dark:text-gray-100">
      <header className="border-b border-border dark:border-gray-800 bg-card dark:bg-gray-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0">
                <Building2 size={22} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight">{company.name}</h1>
                  <StatusBadge tone="brand">Hiring Portal</StatusBadge>
                </div>
                {company.tagline && <p className="text-xs text-brand-600 dark:text-brand-300 mt-0.5">{company.tagline}</p>}
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted mt-1">
                  {company.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} /> {company.location}
                    </span>
                  )}
                  {company.website && (
                    <a href={company.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                      {company.website} <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </div>
            </div>
            {company.careers_enabled && company.slug && (
              <Link
                to={`/careers/${company.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-300 hover:underline"
              >
                <ArrowLeft size={14} /> All {company.name} Openings
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-6 items-start">
          {/* Job Details Panel */}
          <Card className="space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-muted">{job.job_code}</span>
                <StatusBadge tone={job.applications_closed ? 'error' : 'success'}>
                  {job.applications_closed ? 'APPLICATIONS CLOSED' : 'ACCEPTING APPLICATIONS'}
                </StatusBadge>
                <StatusBadge tone="neutral">{(job.employment_type ?? 'FULL_TIME').replace(/_/g, ' ')}</StatusBadge>
              </div>
              <h2 className="text-2xl font-bold mt-2">{job.title}</h2>
              <p className="text-xs text-muted mt-1">
                {[job.department_name, job.designation_title, job.work_location ?? 'Flexible / Remote']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border dark:border-gray-800 p-3.5 text-xs">
              <div>
                <p className="text-muted flex items-center gap-1"><Clock size={12} /> Experience</p>
                <p className="font-mono mt-0.5 font-semibold">
                  {job.experience_min_years != null || job.experience_max_years != null
                    ? `${job.experience_min_years ?? 0}–${job.experience_max_years ?? '10+'} yrs`
                    : 'Any'}
                </p>
              </div>
              <div>
                <p className="text-muted flex items-center gap-1"><Users size={12} /> Applications</p>
                <p className="font-mono mt-0.5 font-semibold">
                  {job.applications_count} / {job.max_applications}
                </p>
              </div>
              {job.remaining_openings != null && (
                <div>
                  <p className="text-muted">Open Positions</p>
                  <p className="font-mono mt-0.5 font-semibold">{job.remaining_openings}</p>
                </div>
              )}
              <div>
                <p className="text-muted flex items-center gap-1"><Calendar size={12} /> Deadline</p>
                <p className="font-mono mt-0.5 font-semibold">
                  {job.application_deadline ? formatDate(job.application_deadline) : 'Open until filled'}
                </p>
              </div>
            </div>

            {job.skills && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">Required Skills</h3>
                <div className="flex flex-wrap gap-1.5">
                  {job.skills
                    .split(/[,;]+/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-full bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-200 text-xs font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">About the Role</h3>
              <div className="text-sm text-primary dark:text-gray-200 whitespace-pre-wrap leading-relaxed">
                {job.description || 'Details will be discussed during screening with our hiring team.'}
              </div>
            </div>

            {company.intro && (
              <div className="pt-3 border-t border-border dark:border-gray-800">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted mb-1">About {company.name}</h3>
                <p className="text-xs text-muted whitespace-pre-line">{company.intro}</p>
              </div>
            )}
          </Card>

          {/* Application Submission Card */}
          <Card title="Submit Your Application" subtitle="No HRMS account required — verify email via OTP and apply in minutes">
            {receipt ? (
              <div className="space-y-4 py-4">
                <div className="rounded-xl border border-success-100 bg-success-50 dark:bg-success-900/20 p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 size={22} className="text-success shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1.5">
                      <p className="font-bold text-base text-success-700 dark:text-success-100">Application Submitted!</p>
                      <p className="text-primary dark:text-gray-200">
                        Your application for <strong>{receipt.job_title}</strong> ({receipt.job_code}) has entered our recruitment pipeline.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-success-200 dark:border-success-800 bg-white/80 dark:bg-gray-900/60 p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-muted uppercase tracking-wide">Application Reference</p>
                      <p className="font-mono text-sm font-bold text-primary dark:text-gray-100">{receipt.application_ref}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await navigator.clipboard.writeText(receipt.application_ref);
                        setCopiedRef(true);
                        setTimeout(() => setCopiedRef(false), 2000);
                      }}
                      leftIcon={<Copy size={12} />}
                    >
                      {copiedRef ? 'Copied' : 'Copy Ref'}
                    </Button>
                  </div>
                </div>
              </div>
            ) : job.applications_closed ? (
              <div className="py-6">
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-5 flex items-start gap-3">
                  <Lock size={20} className="text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">{closedInfo.title}</p>
                    <p className="text-xs text-amber-800 dark:text-amber-200">{closedInfo.description}</p>
                    <p className="text-[11px] font-mono text-muted pt-1">
                      Capacity: {job.applications_count} / {job.max_applications} applications
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Step 1: Email Verification */}
                <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-3 bg-gray-50/60 dark:bg-gray-900/40">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-brand-500 text-white text-xs font-bold flex items-center justify-center">1</span>
                      <span className="text-xs font-semibold">Verify Your Email</span>
                    </div>
                    {verificationToken ? (
                      <StatusBadge tone="success">
                        <ShieldCheck size={12} /> Verified
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="neutral">Required</StatusBadge>
                    )}
                  </div>

                  {otpError && (
                    <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-900/20 px-3 py-2 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
                      <AlertCircle size={14} /> <span>{otpError}</span>
                    </div>
                  )}

                  {verificationToken ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono text-success-700 dark:text-success-200">
                        <Mail size={13} /> {email}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setVerificationToken(null);
                          setOtpSent(false);
                          setOtpCode('');
                          setDevOtpHint(null);
                        }}
                        className="text-brand-600 dark:text-brand-300 hover:underline text-[11px]"
                      >
                        Change Email
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <form onSubmit={handleSendOtp} className="flex flex-col sm:flex-row gap-2 items-end">
                        <div className="flex-1 w-full">
                          <FormInput
                            label="Email Address"
                            type="email"
                            required
                            disabled={otpSent}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="candidate@example.com"
                          />
                        </div>
                        <Button type="submit" size="sm" variant="secondary" isLoading={otpBusy && !otpSent}>
                          {otpSent ? 'Resend OTP' : 'Send Verification OTP'}
                        </Button>
                      </form>

                      {otpSent && (
                        <form onSubmit={handleVerifyOtp} className="space-y-2">
                          {devOtpHint && (
                            <p className="text-[11px] font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1.5 rounded border border-amber-200 dark:border-amber-800">
                              Local Dev Mode OTP: <strong>{devOtpHint}</strong>
                            </p>
                          )}
                          <div className="flex flex-col sm:flex-row gap-2 items-end">
                            <div className="flex-1 w-full">
                              <FormInput
                                label="6-Digit Verification OTP"
                                required
                                maxLength={6}
                                value={otpCode}
                                onChange={(e) => setOtpCode(e.target.value)}
                                placeholder="Enter 6-digit OTP"
                              />
                            </div>
                            <Button type="submit" size="sm" isLoading={otpBusy}>
                              Verify Email
                            </Button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>

                {/* Step 2: Candidate Details Form */}
                <form onSubmit={handleSubmit} className={`space-y-3.5 ${!verificationToken ? 'opacity-60 pointer-events-none select-none' : ''}`}>
                  <div className="flex items-center gap-2">
                    <span className="h-6 w-6 rounded-full bg-brand-500 text-white text-xs font-bold flex items-center justify-center">2</span>
                    <span className="text-xs font-semibold">Candidate Profile & Resume</span>
                  </div>

                  {submitError && (
                    <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-900/20 px-3 py-2 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
                      <AlertCircle size={14} /> <span>{submitError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormInput label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Sharma" />
                    <FormInput label="Phone Number" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                    <FormInput label="Current Location" value={currentLocation} onChange={(e) => setCurrentLocation(e.target.value)} placeholder="Bengaluru, India" />
                    <FormSelect
                      label="How did you find this role?"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      options={[
                        { label: 'Direct Application Link', value: 'OTHER' },
                        { label: 'LinkedIn', value: 'LINKEDIN' },
                        { label: 'Naukri', value: 'NAUKRI' },
                        { label: 'Company Careers Page', value: 'CAREERS_PAGE' },
                        { label: 'WhatsApp', value: 'WHATSAPP' },
                        { label: 'Employee Referral', value: 'REFERRAL' },
                      ]}
                    />
                    <FormInput label="Total Experience (yrs)" type="number" step="0.5" min={0} value={totalExp} onChange={(e) => setTotalExp(e.target.value)} />
                    <FormInput label="Relevant Experience (yrs)" type="number" step="0.5" min={0} value={relevantExp} onChange={(e) => setRelevantExp(e.target.value)} />
                    <FormInput label="Current Annual CTC (INR)" type="number" min={0} value={currentCtc} onChange={(e) => setCurrentCtc(e.target.value)} />
                    <FormInput label="Expected Annual CTC (INR)" type="number" min={0} value={expectedCtc} onChange={(e) => setExpectedCtc(e.target.value)} />
                    <FormInput label="Notice Period (days)" type="number" min={0} max={365} value={noticeDays} onChange={(e) => setNoticeDays(e.target.value)} />
                    <FormInput label="Highest Qualification" value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="B.Tech CSE / MBA" />
                    <FormInput label="College / University" value={college} onChange={(e) => setCollege(e.target.value)} />
                    <FormInput label="Previous / Current Company" value={currentCompany} onChange={(e) => setCurrentCompany(e.target.value)} />
                    <FormInput label="Current / Last Role" value={currentDesignation} onChange={(e) => setCurrentDesignation(e.target.value)} />
                  </div>

                  <FormInput
                    label="Skills (comma-separated)"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="TypeScript, React, Node.js, MySQL"
                  />

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      <span className="inline-flex items-center gap-1">
                        <FileText size={13} /> Resume / CV (PDF or DOCX, max 5 MB)
                      </span>
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
                      className="text-xs w-full file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:text-xs"
                    />
                    {resumeFile && (
                      <p className="text-[11px] text-muted mt-1">
                        Selected: {resumeFile.name} ({Math.round(resumeFile.size / 1024)} KB)
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">Cover Letter (optional)</label>
                    <textarea
                      rows={3}
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      placeholder="Briefly share why you are a great fit for this role..."
                      className="w-full rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 px-3 py-2 text-xs text-primary dark:text-gray-100"
                    />
                  </div>

                  <label className="flex items-start gap-2 text-xs text-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 rounded border-border"
                      required
                    />
                    <span>
                      I confirm the details provided are accurate and consent to {company.name} storing and processing my application data for recruitment.
                    </span>
                  </label>

                  <Button type="submit" variant="secondary" className="w-full" isLoading={submitting} disabled={!verificationToken} leftIcon={<Send size={14} />}>
                    Submit Application
                  </Button>
                </form>
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
