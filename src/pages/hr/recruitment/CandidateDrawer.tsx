import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  FileCheck,
  MessageSquarePlus,
  Send,
  Sparkles,
  Star,
  Upload,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { Button, FormInput, FormSelect, Skeleton, SlideOverDrawer, StatusBadge } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrRecruitmentApi } from '@/lib/hrApi';
import type { CandidateDetailResponse } from '@/types/hr';
import { formatDateTime, formatINR } from '@/utils/format';
import type { RecActionKind } from './RecruitmentActionModals';

interface CandidateDrawerProps {
  candidateId: number | null;
  canWrite: boolean;
  isManager?: boolean;
  onClose: () => void;
  onAction: (kind: RecActionKind, detail: CandidateDetailResponse) => void;
  onUpdated: () => void;
}

const HR_TARGET_STAGES = [
  { label: 'APPLIED', value: 'APPLIED' },
  { label: 'SCREENING', value: 'SCREENING' },
  { label: 'INTERVIEW', value: 'INTERVIEW' },
  { label: 'OFFER', value: 'OFFER' },
  { label: 'HIRED', value: 'HIRED' },
  { label: 'REJECTED', value: 'REJECTED' },
];

const MANAGER_TARGET_STAGES = [
  { label: 'APPLIED', value: 'APPLIED' },
  { label: 'SCREENING', value: 'SCREENING' },
  { label: 'INTERVIEW', value: 'INTERVIEW' },
  { label: 'INTERVIEW_SCHEDULED', value: 'INTERVIEW_SCHEDULED' },
  { label: 'FEEDBACK_RECEIVED', value: 'FEEDBACK_RECEIVED' },
  { label: 'REJECTED', value: 'REJECTED' },
];

export function CandidateDrawer({ candidateId, canWrite, isManager = false, onClose, onAction, onUpdated }: CandidateDrawerProps) {
  const [detail, setDetail] = useState<CandidateDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [targetStage, setTargetStage] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [screenKeywords, setScreenKeywords] = useState('');
  const [screenFile, setScreenFile] = useState<File | null>(null);

  const [reschedId, setReschedId] = useState<number | null>(null);
  const [reschedStart, setReschedStart] = useState('');
  const [reschedEnd, setReschedEnd] = useState('');
  const [reschedLink, setReschedLink] = useState('');
  const [declineOfferId, setDeclineOfferId] = useState<number | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  const load = useCallback(async () => {
    if (!candidateId) return;
    setLoading(true);
    setErr(null);
    try {
      const data = await hrRecruitmentApi.candidateDetail(candidateId);
      setDetail(data);
      setTargetStage(data.candidate.stage);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Unable to load candidate.');
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    if (candidateId) {
      setMsg(null);
      load();
    } else {
      setDetail(null);
    }
  }, [candidateId, load]);

  const downloadResume = async () => {
    if (!detail) return;
    const blob = await hrRecruitmentApi.downloadResume(detail.candidate.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = detail.candidate.resume_original_name || 'resume.pdf';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStageChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail || !targetStage || targetStage === detail.candidate.stage) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await hrRecruitmentApi.changeStage(detail.candidate.id, {
        to_stage: targetStage,
        note: stageNote.trim() || undefined,
      });
      setStageNote('');
      setMsg(`Stage updated to ${targetStage}.`);
      await load();
      onUpdated();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Stage transition blocked.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail || !noteInput.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await hrRecruitmentApi.addNote(detail.candidate.id, noteInput.trim());
      setNoteInput('');
      await load();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Unable to add note.');
    } finally {
      setBusy(false);
    }
  };

  const handleScreen = async () => {
    if (!detail) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (screenFile) {
        const fd = new FormData();
        fd.append('resume', screenFile);
        if (screenKeywords.trim()) fd.append('keywords', screenKeywords.trim());
        fd.append('move_to_screening', 'true');
        await hrRecruitmentApi.screenCandidate(detail.candidate.id, fd);
        setScreenFile(null);
      } else {
        await hrRecruitmentApi.screenCandidate(detail.candidate.id, {
          keywords: screenKeywords.trim() || undefined,
          move_to_screening: detail.candidate.stage === 'APPLIED',
        });
      }
      setMsg('Resume screened and match score updated.');
      await load();
      onUpdated();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Resume screening failed.');
    } finally {
      setBusy(false);
    }
  };

  const offerAction = async (offerId: number, action: 'submit' | 'send' | 'accept' | 'decline', reason?: string) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (action === 'submit') {
        await hrRecruitmentApi.submitOffer(offerId);
        setMsg('Offer submitted for Company Admin approval.');
      } else if (action === 'send') {
        const out = await hrRecruitmentApi.sendOffer(offerId);
        setMsg(
          out.dev_offer_response_url
            ? `Offer sent. Candidate single-use response link (DEV_LOG): ${out.dev_offer_response_url}`
            : 'Offer email & single-use response link sent to candidate.',
        );
      } else {
        await hrRecruitmentApi.respondOffer(offerId, { accepted: action === 'accept', decline_reason: reason || undefined });
      }
      setDeclineOfferId(null);
      setDeclineReason('');
      await load();
      onUpdated();
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : 'Offer action failed.');
    } finally {
      setBusy(false);
    }
  };

  const interviewAction = async (interviewId: number, action: 'CANCEL' | 'NO_SHOW' | 'RESCHEDULE') => {
    setBusy(true);
    try {
      if (action === 'RESCHEDULE') {
        await hrRecruitmentApi.updateInterview(interviewId, {
          action: 'RESCHEDULE',
          scheduled_start: new Date(reschedStart).toISOString(),
          scheduled_end: new Date(reschedEnd).toISOString(),
          meeting_link: reschedLink.trim() || undefined,
        });
        setReschedId(null);
      } else {
        await hrRecruitmentApi.updateInterview(interviewId, { action });
      }
      await load();
      onUpdated();
    } finally {
      setBusy(false);
    }
  };

  const c = detail?.candidate;
  const latestOffer = detail?.offers[0];

  return (
    <SlideOverDrawer
      open={Boolean(candidateId)}
      onClose={onClose}
      width={620}
      title={c?.full_name ?? 'Candidate Profile'}
      subtitle={c ? `${c.job_title} (${c.job_code}) · ${c.email}` : ''}
    >
      {loading && !detail ? (
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : detail && c ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StatusBadge tone={c.stage === 'HIRED' || c.stage === 'OFFER' || c.stage === 'OFFERED' ? 'success' : c.stage === 'REJECTED' ? 'error' : 'brand'} dot>
                {c.stage.replace(/_/g, ' ')}
              </StatusBadge>
              {c.screening_score != null && (
                <StatusBadge tone={c.screening_score >= 60 ? 'success' : c.screening_score >= 30 ? 'warning' : 'neutral'}>
                  JD Match {c.screening_score}%
                </StatusBadge>
              )}
            </div>
            {c.resume_path && (
              <Button size="sm" variant="outline" onClick={downloadResume} leftIcon={<Download size={13} />}>
                Resume
              </Button>
            )}
          </div>

          {msg && (
            <div className="rounded-lg border border-success-100 bg-success-50 dark:bg-success-700/20 px-3 py-2 text-xs text-success-700 dark:text-success-100">
              {msg}
            </div>
          )}
          {err && (
            <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-700/20 px-3 py-2 text-xs text-error-700 dark:text-error-100">
              {err}
            </div>
          )}

          {/* Controlled Stage Transition & Workflow Actions */}
          {canWrite && !['HIRED', 'REJECTED', 'WITHDRAWN'].includes(c.stage) && (
            <div className="space-y-3 rounded-xl border border-border dark:border-gray-800 p-3 bg-gray-50/60 dark:bg-gray-950/30">
              <div className="flex flex-wrap gap-2">
                {!isManager && ['APPLIED', 'SCREENING', 'TEST_LOGGED'].includes(c.stage) && (
                  <Button size="sm" variant="outline" onClick={() => onAction('testLink', detail)} leftIcon={<Send size={13} />}>Send Test Link</Button>
                )}
                {!isManager && c.stage === 'TEST_LINK_SENT' && detail.tests[0] && (
                  <Button size="sm" variant="secondary" onClick={() => onAction('testResult', detail)}>Log Test Score</Button>
                )}
                {['APPLIED', 'SCREENING', 'TEST_LOGGED', 'INTERVIEW', 'INTERVIEW_SCHEDULED', 'FEEDBACK_RECEIVED'].includes(c.stage) && (
                  <Button size="sm" variant="secondary" onClick={() => onAction('interview', detail)} leftIcon={<Calendar size={13} />}>
                    Schedule Interview (.ics)
                  </Button>
                )}
                {detail.interviews.some((i) => i.status !== 'CANCELLED') && (
                  <Button size="sm" variant="outline" onClick={() => onAction('feedback', detail)} leftIcon={<Star size={13} />}>
                    Panelist Scorecard
                  </Button>
                )}
                {!isManager && ['INTERVIEW', 'FEEDBACK_RECEIVED', 'OFFER'].includes(c.stage) && !latestOffer && (
                  <Button size="sm" onClick={() => onAction('offer', detail)} leftIcon={<FileCheck size={13} />}>Create Offer</Button>
                )}
                {!isManager && latestOffer?.status === 'DRAFT' && (
                  <Button size="sm" variant="secondary" isLoading={busy} onClick={() => offerAction(latestOffer.id, 'submit')}>
                    Submit Offer for Approval
                  </Button>
                )}
                {!isManager && (latestOffer?.status === 'APPROVED' || latestOffer?.status === 'PENDING_APPROVAL') && (
                  <Button size="sm" variant="secondary" isLoading={busy} onClick={() => offerAction(latestOffer.id, 'send')}>
                    Send Offer to Candidate
                  </Button>
                )}
                {!isManager && latestOffer?.status === 'SENT' && (
                  <>
                    <Button size="sm" variant="secondary" isLoading={busy} onClick={() => offerAction(latestOffer.id, 'accept')} leftIcon={<CheckCircle2 size={13} />}>
                      Mark Accepted
                    </Button>
                    <Button size="sm" variant="outline" isLoading={busy} onClick={() => { setDeclineReason(''); setDeclineOfferId(latestOffer.id); }}>
                      Mark Declined
                    </Button>
                  </>
                )}
                {!isManager && latestOffer?.status === 'ACCEPTED' && !c.hired_employee_id && (
                  <Button size="sm" onClick={() => onAction('convert', detail)} leftIcon={<UserPlus size={13} />}>
                    Convert to Employee
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => onAction('reject', detail)} leftIcon={<XCircle size={13} className="text-error" />}>
                  Reject
                </Button>
              </div>

              <form onSubmit={handleStageChange} className="flex flex-wrap items-center gap-2 pt-2 border-t border-border dark:border-gray-800">
                <div className="w-40">
                  <FormSelect
                    value={targetStage}
                    onChange={(e) => setTargetStage(e.target.value)}
                    options={isManager ? MANAGER_TARGET_STAGES : HR_TARGET_STAGES}
                  />
                </div>
                <div className="flex-1 min-w-[140px]">
                  <FormInput placeholder="Transition note (optional)" value={stageNote} onChange={(e) => setStageNote(e.target.value)} />
                </div>
                <Button type="submit" size="sm" variant="outline" isLoading={busy} disabled={targetStage === c.stage}>
                  Move Stage
                </Button>
              </form>
            </div>
          )}

          {declineOfferId && (
            <div className="rounded-xl border border-border dark:border-gray-800 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span>Decline Offer Reason</span>
                <button type="button" onClick={() => setDeclineOfferId(null)} className="text-muted"><X size={14} /></button>
              </div>
              <FormInput placeholder="Candidate declined reason (optional)" value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setDeclineOfferId(null)}>Cancel</Button>
                <Button size="sm" variant="danger" isLoading={busy} onClick={() => offerAction(declineOfferId, 'decline', declineReason.trim())}>Confirm Decline</Button>
              </div>
            </div>
          )}

          {/* Candidate Summary */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-border dark:border-gray-800 p-3 text-xs">
            {c.application_ref && (
              <div><p className="text-muted">Application Ref</p><p className="font-mono font-semibold">{c.application_ref}</p></div>
            )}
            {c.department_name && (
              <div><p className="text-muted">Department</p><p className="font-medium">{c.department_name}</p></div>
            )}
            <div><p className="text-muted">Source / Partner</p><p className="font-medium">{c.partner ?? c.source}</p></div>
            <div><p className="text-muted">Phone</p><p className="font-mono">{c.phone ?? '—'}</p></div>
            {c.current_location && (
              <div><p className="text-muted">Current Location</p><p>{c.current_location}</p></div>
            )}
            <div><p className="text-muted">Current Role / Co.</p><p>{c.current_designation ? `${c.current_designation} @ ` : ''}{c.current_company ?? '—'}</p></div>
            <div>
              <p className="text-muted">Experience (Total / Rel.)</p>
              <p className="font-mono">
                {c.total_experience_years != null ? `${c.total_experience_years} yrs` : '—'}
                {c.relevant_experience_years != null ? ` (${c.relevant_experience_years} rel.)` : ''}
              </p>
            </div>
            <div><p className="text-muted">Current / Expected CTC</p><p className="font-mono">{c.current_ctc ? formatINR(c.current_ctc) : '—'} / {c.expected_ctc ? formatINR(c.expected_ctc) : '—'}</p></div>
            <div><p className="text-muted">Notice Period</p><p className="font-mono">{c.notice_period_days != null ? `${c.notice_period_days} days` : '—'}</p></div>
            {(c.highest_qualification || c.college_university) && (
              <div>
                <p className="text-muted">Education</p>
                <p>{[c.highest_qualification, c.college_university].filter(Boolean).join(' · ')}</p>
              </div>
            )}
            <div className="col-span-2"><p className="text-muted">Skills</p><p>{c.skills ?? '—'}</p></div>
            {c.cover_letter && <div className="col-span-2"><p className="text-muted">Cover Letter</p><p className="whitespace-pre-wrap">{c.cover_letter}</p></div>}
            {c.remarks && <div className="col-span-2"><p className="text-muted">Remarks</p><p>{c.remarks}</p></div>}
          </div>

          {/* Resume Screening Card */}
          <section className="rounded-xl border border-border dark:border-gray-800 p-3.5 text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold flex items-center gap-1.5 text-primary dark:text-gray-100">
                <Sparkles size={14} className="text-brand-500" /> Resume Screening & Keyword Match
              </h4>
              {detail.screening && (
                <span className="font-mono font-semibold text-brand-600 dark:text-brand-200">{detail.screening.score}% Match</span>
              )}
            </div>
            {detail.screening && (
              <div className="space-y-1.5">
                {detail.screening.matchedKeywords.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {detail.screening.matchedKeywords.map((kw) => (
                      <span key={kw} className="px-2 py-0.5 rounded-full bg-success-50 text-success-700 dark:bg-success-900/30 dark:text-success-200 font-mono text-[11px]">
                        ✓ {kw}
                      </span>
                    ))}
                  </div>
                )}
                {detail.screening.missingKeywords.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {detail.screening.missingKeywords.slice(0, 8).map((kw) => (
                      <span key={kw} className="px-2 py-0.5 rounded-full bg-gray-100 text-muted dark:bg-gray-800 font-mono text-[11px]">
                        − {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
            {canWrite && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border dark:border-gray-800">
                <FormInput
                  placeholder="Custom keywords (optional, comma-separated)"
                  value={screenKeywords}
                  onChange={(e) => setScreenKeywords(e.target.value)}
                />
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setScreenFile(e.target.files?.[0] ?? null)}
                  className="text-[11px]"
                />
                <Button size="sm" variant="outline" isLoading={busy} onClick={handleScreen} leftIcon={<Upload size={12} />}>
                  Screen Resume
                </Button>
              </div>
            )}
          </section>

          {detail.tests.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">External Tests</h4>
              {detail.tests.map((t) => (
                <div key={t.id} className="rounded-lg border border-border dark:border-gray-800 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {t.test_name} {t.provider ? `(${t.provider})` : ''}
                        {t.duration_minutes ? ` · ${t.duration_minutes}m` : ''}
                      </p>
                      <p className="text-muted font-mono truncate max-w-xs">{t.test_link}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {t.pass_fail && <StatusBadge tone={t.pass_fail === 'PASS' ? 'success' : 'error'}>{t.pass_fail}</StatusBadge>}
                      <StatusBadge tone={t.result_status === 'PASSED' ? 'success' : 'info'}>
                        {t.result_status}{t.score != null ? ` (${t.score}/${t.max_score ?? '?'})` : ''}
                      </StatusBadge>
                    </div>
                  </div>
                  {t.instructions && <p className="text-muted">Instructions: {t.instructions}</p>}
                  {t.remarks && <p className="text-muted">Remarks: {t.remarks}</p>}
                </div>
              ))}
            </section>
          )}

          {detail.interviews.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Interviews & Feedback</h4>
              {detail.interviews.map((i) => (
                <div key={i.id} className="rounded-lg border border-border dark:border-gray-800 p-3 text-xs space-y-2">
                  <div className="flex justify-between font-medium">
                    <span>Round {i.round_no}: {i.round_name ?? i.interview_mode}</span>
                    <StatusBadge tone="brand">{i.status}</StatusBadge>
                  </div>
                  <p className="text-muted font-mono">{formatDateTime(i.scheduled_start)} · Panel: {i.panel ?? '—'}</p>
                  {i.instructions && <p className="text-muted">Instructions: {i.instructions}</p>}
                  {canWrite && ['SCHEDULED', 'RESCHEDULED'].includes(i.status) && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <Button size="sm" variant="outline" onClick={() => { setReschedId(i.id); setReschedLink(i.meeting_link ?? ''); }}>Reschedule</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => interviewAction(i.id, 'NO_SHOW')}>No Show</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => interviewAction(i.id, 'CANCEL')}><span className="text-error">Cancel</span></Button>
                    </div>
                  )}
                  {reschedId === i.id && (
                    <div className="pt-2 border-t border-border dark:border-gray-800 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <FormInput label="New Start" type="datetime-local" value={reschedStart} onChange={(e) => setReschedStart(e.target.value)} />
                        <FormInput label="New End" type="datetime-local" value={reschedEnd} onChange={(e) => setReschedEnd(e.target.value)} />
                      </div>
                      <FormInput label="Meeting Link" value={reschedLink} onChange={(e) => setReschedLink(e.target.value)} />
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setReschedId(null)}>Close</Button>
                        <Button size="sm" variant="secondary" isLoading={busy} disabled={!reschedStart || !reschedEnd} onClick={() => interviewAction(i.id, 'RESCHEDULE')}>Save Reschedule</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {detail.feedback.map((f) => {
                const locked = f.is_locked !== 0 && f.is_locked !== false;
                return (
                  <div key={f.id} className="rounded-lg border border-border dark:border-gray-800 p-3 text-xs space-y-1">
                    <div className="flex flex-wrap justify-between items-center gap-1.5 font-medium">
                      <span>{f.interviewer} (R{f.round_no})</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {f.decision_recommendation && (
                          <StatusBadge tone={f.decision_recommendation === 'SELECT' ? 'success' : f.decision_recommendation === 'REJECT' ? 'error' : 'info'}>
                            {f.decision_recommendation.replace(/_/g, ' ')}
                          </StatusBadge>
                        )}
                        {f.pass_fail && <StatusBadge tone={f.pass_fail === 'PASS' ? 'success' : 'error'}>{f.pass_fail}</StatusBadge>}
                        <StatusBadge tone={f.recommendation.includes('HIRE') ? 'success' : 'warning'}>{f.overall_rating}/5 · {f.recommendation}</StatusBadge>
                        {locked ? <StatusBadge tone="neutral">Locked</StatusBadge> : <StatusBadge tone="warning">Reopened</StatusBadge>}
                      </div>
                    </div>
                    {f.strengths && <p className="text-muted mt-1">Strengths: {f.strengths}</p>}
                    {f.concerns && <p className="text-muted">Concerns: {f.concerns}</p>}
                    {f.comments && <p className="text-muted">Comments: {f.comments}</p>}
                    {f.reopen_reason && <p className="text-amber-700 dark:text-amber-300">Reopen reason: {f.reopen_reason}</p>}
                    {canWrite && !isManager && locked && detail.interviews[0] && (
                      <div className="pt-1 flex justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={async () => {
                            const reason = window.prompt('Reason for reopening this locked scorecard (audit logged):');
                            if (!reason || !reason.trim()) return;
                            const matchInterview = detail.interviews.find((iv) => iv.round_no === f.round_no) ?? detail.interviews[0];
                            if (!matchInterview) return;
                            setBusy(true);
                            setErr(null);
                            try {
                              await hrRecruitmentApi.reopenFeedback(matchInterview.id, f.id, reason.trim());
                              setMsg('Scorecard reopened for interviewer revision.');
                              await load();
                            } catch (e2) {
                              setErr(e2 instanceof ApiError ? e2.message : 'Unable to reopen scorecard.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Reopen Scorecard
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          {canWrite && !isManager && ['APPLIED', 'SCREENING', 'TEST_LINK_SENT', 'TEST_LOGGED', 'INTERVIEW', 'INTERVIEW_SCHEDULED', 'FEEDBACK_RECEIVED'].includes(c.stage) && (
            <section className="rounded-xl border border-brand/20 bg-brand-tint/20 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-primary dark:text-gray-100">HR Final Hiring Decision</h4>
                  <p className="text-muted">Interviewer scorecards advise; HR makes the final decision.</p>
                </div>
                <StatusBadge tone="brand">{c.stage}</StatusBadge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="primary" disabled={busy} onClick={() => onAction('offer', detail)}>Select & Create Offer</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => onAction('interview', detail)}>Schedule Another Round</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => onAction('reject', detail)}><span className="text-error">Reject</span></Button>
              </div>
            </section>
          )}

          {detail.offers.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Offers</h4>
              {detail.offers.map((o) => (
                <div key={o.id} className="rounded-lg border border-border dark:border-gray-800 p-3 text-xs space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-semibold font-mono">{formatINR(o.offered_ctc)} / yr</p>
                      <p className="text-muted font-mono">
                        Joining: {o.joining_date}{o.expiry_date ? ` · Valid till: ${o.expiry_date}` : ''}
                      </p>
                      {(o.department_name || o.designation_title || o.manager_name) && (
                        <p className="text-muted">
                          {[o.designation_title, o.department_name, o.manager_name ? `Mgr: ${o.manager_name}` : null].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {o.remarks && <p className="text-muted mt-0.5">{o.remarks}</p>}
                      {o.decline_reason && <p className="text-error mt-0.5">Declined reason: {o.decline_reason}</p>}
                    </div>
                    <StatusBadge tone={o.status === 'ACCEPTED' || o.status === 'APPROVED' ? 'success' : o.status === 'PENDING_APPROVAL' ? 'warning' : o.status === 'REJECTED' || o.status === 'DECLINED' ? 'error' : 'info'}>
                      {o.status}
                    </StatusBadge>
                  </div>
                  {canWrite && !isManager && o.status === 'SENT' && (
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          setErr(null);
                          setMsg(null);
                          try {
                            const out = await hrRecruitmentApi.resendOffer(o.id);
                            setMsg(
                              out.dev_offer_response_url
                                ? `Offer response link re-issued (DEV_LOG): ${out.dev_offer_response_url}`
                                : 'Offer email & response link re-sent to candidate.',
                            );
                            await load();
                          } catch (e2) {
                            setErr(e2 instanceof ApiError ? e2.message : 'Unable to resend offer link.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Resend Offer Link
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}

          {/* Internal HR Notes */}
          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Internal Notes</h4>
            {canWrite && (
              <form onSubmit={handleAddNote} className="flex gap-2">
                <FormInput placeholder="Add internal recruitment note..." value={noteInput} onChange={(e) => setNoteInput(e.target.value)} />
                <Button type="submit" size="sm" variant="outline" isLoading={busy} leftIcon={<MessageSquarePlus size={13} />}>Add</Button>
              </form>
            )}
            <div className="space-y-1.5 text-xs">
              {(detail.notes ?? []).length === 0 ? (
                <p className="text-muted">No internal notes yet.</p>
              ) : (
                (detail.notes ?? []).map((n) => (
                  <div key={n.id} className="rounded-lg border border-border dark:border-gray-800 px-3 py-2">
                    <div className="flex justify-between text-[11px] text-muted">
                      <span className="font-semibold text-primary dark:text-gray-200">{n.author}</span>
                      <span className="font-mono">{formatDateTime(n.created_at)}</span>
                    </div>
                    <p className="mt-0.5">{n.note}</p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Stage History</h4>
            <div className="space-y-1.5 text-xs">
              {detail.history.map((h) => (
                <div key={h.id} className="flex justify-between text-muted">
                  <span>{h.from_stage ? `${h.from_stage} → ` : ''}<strong className="text-primary dark:text-gray-200">{h.to_stage}</strong> {h.note ? `(${h.note})` : ''}</span>
                  <span className="font-mono">{formatDateTime(h.changed_at)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </SlideOverDrawer>
  );
}
