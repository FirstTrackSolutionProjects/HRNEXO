import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Download, Star, Video, X } from 'lucide-react';
import { Button, Card, EmptyState, FormInput, FormSelect, StatusBadge } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrRecruitmentApi } from '@/lib/hrApi';
import type { MyInterviewRow } from '@/types/hr';
import { formatDateTime } from '@/utils/format';

export function EmployeeInterviewsPage({ embedded = false }: { embedded?: boolean }) {
  const [interviews, setInterviews] = useState<MyInterviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [target, setTarget] = useState<MyInterviewRow | null>(null);
  const [tech, setTech] = useState('4');
  const [comm, setComm] = useState('4');
  const [prob, setProb] = useState('4');
  const [culture, setCulture] = useState('4');
  const [overall, setOverall] = useState('4');
  const [rec, setRec] = useState<'STRONG_HIRE' | 'HIRE' | 'HOLD' | 'NO_HIRE'>('HIRE');
  const [decisionRec, setDecisionRec] = useState<'SELECT' | 'REJECT' | 'FURTHER_ROUND'>('SELECT');
  const [passFail, setPassFail] = useState<'PASS' | 'FAIL'>('PASS');
  const [strengths, setStrengths] = useState('');
  const [concerns, setConcerns] = useState('');
  const [comments, setComments] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setInterviews(await hrRecruitmentApi.myInterviews());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load interview assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitScorecard = async (e: FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await hrRecruitmentApi.submitFeedback(target.id, {
        technical_rating: Number(tech),
        communication_rating: Number(comm),
        problem_solving_rating: Number(prob),
        culture_fit_rating: Number(culture),
        overall_rating: Number(overall),
        recommendation: rec,
        decision_recommendation: decisionRec,
        pass_fail: passFail,
        strengths: strengths.trim() || undefined,
        concerns: concerns.trim() || undefined,
        comments: comments.trim() || undefined,
      });
      setInfo(`Scorecard submitted & locked for ${target.candidate_name} (${target.round_name ?? `Round ${target.round_no}`}).`);
      setTarget(null);
      setStrengths('');
      setConcerns('');
      setComments('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit feedback.');
    } finally {
      setBusy(false);
    }
  };

  const ratings = ['5', '4', '3', '2', '1'].map((n) => ({ label: `${n} / 5`, value: n }));

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">My Interview Panel</h1>
          <p className="text-sm text-muted mt-0.5">View candidate interviews assigned to you and submit feedback scorecards.</p>
        </div>
      )}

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

      <Card padded={false} title="Assigned Interviews" subtitle={`${interviews.length} rounds`}>
        {!loading && interviews.length === 0 ? (
          <EmptyState icon={<Calendar size={20} />} title="No panel interviews assigned" description="When HR adds you to an interview panel, rounds appear here." />
        ) : (
          <div className="divide-y divide-border dark:divide-gray-800">
            {interviews.map((i) => (
              <div key={i.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200 flex items-center justify-center shrink-0">
                    <Video size={16} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{i.candidate_name}</p>
                      <StatusBadge tone="brand">
                        R{i.round_no}{i.round_name ? ` · ${i.round_name}` : ''}
                      </StatusBadge>
                      <StatusBadge tone={i.status === 'COMPLETED' ? 'success' : i.status === 'CANCELLED' ? 'error' : 'info'}>
                        {i.status}
                      </StatusBadge>
                      {Boolean(i.feedback_submitted) && (
                        <StatusBadge tone={i.my_feedback_locked === 0 || i.my_feedback_locked === false ? 'warning' : 'success'}>
                          {i.my_feedback_locked === 0 || i.my_feedback_locked === false ? 'Reopened by HR' : 'Feedback Locked'}
                        </StatusBadge>
                      )}
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      {i.job_title} · {i.interview_mode} · <span className="font-mono">{formatDateTime(i.scheduled_start)} → {formatDateTime(i.scheduled_end)}</span>
                    </p>
                    {(i.candidate_skills || i.total_experience_years != null || i.current_company) && (
                      <p className="text-[11px] text-muted mt-0.5">
                        {i.current_designation ? `${i.current_designation} @ ` : ''}{i.current_company ?? ''}
                        {i.total_experience_years != null ? ` · ${i.total_experience_years}y exp` : ''}
                        {i.candidate_skills ? ` · Skills: ${i.candidate_skills}` : ''}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-1">
                      {i.instructions && <span className="text-[11px] text-muted">Instructions: {i.instructions}</span>}
                      {i.meeting_link && (
                        <a href={i.meeting_link} target="_blank" rel="noreferrer" className="text-xs text-brand-600 dark:text-brand-200 hover:underline">
                          Join interview link →
                        </a>
                      )}
                      {i.resume_original_name && (
                        <button
                          type="button"
                          onClick={async () => {
                            const blob = await hrRecruitmentApi.downloadInterviewResume(i.id);
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = i.resume_original_name || 'resume.pdf';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="text-xs text-brand-600 dark:text-brand-200 hover:underline inline-flex items-center gap-1"
                        >
                          <Download size={12} /> Download Resume
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {i.status !== 'CANCELLED' && (
                  <Button
                    size="sm"
                    variant={i.feedback_submitted ? 'outline' : 'secondary'}
                    leftIcon={<Star size={13} />}
                    onClick={() => {
                      setTech(String(i.my_technical_rating ?? 4));
                      setComm(String(i.my_communication_rating ?? 4));
                      setProb(String(i.my_problem_solving_rating ?? 4));
                      setCulture(String(i.my_culture_fit_rating ?? 4));
                      setOverall(String(i.my_overall_rating ?? 4));
                      setRec((i.my_recommendation as typeof rec) ?? 'HIRE');
                      setDecisionRec(i.my_decision_recommendation ?? 'SELECT');
                      setPassFail(i.my_pass_fail ?? 'PASS');
                      setStrengths(i.my_strengths ?? '');
                      setConcerns(i.my_concerns ?? '');
                      setComments(i.my_comments ?? '');
                      setTarget(i);
                    }}
                  >
                    {i.feedback_submitted
                      ? i.my_feedback_locked === 0 || i.my_feedback_locked === false
                        ? 'Resubmit Reopened Scorecard'
                        : 'View Locked Scorecard'
                      : 'Submit Scorecard'}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {target && (() => {
        const isLocked = Boolean(target.feedback_submitted) && target.my_feedback_locked !== 0 && target.my_feedback_locked !== false;
        return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setTarget(null)} />
          <form onSubmit={submitScorecard} className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Interview Scorecard</h3>
                <p className="text-xs text-muted">{target.candidate_name} · {target.job_title} (Round {target.round_no})</p>
              </div>
              <button type="button" onClick={() => setTarget(null)} className="text-muted"><X size={18} /></button>
            </div>
            {isLocked && (
              <div className="rounded-lg border border-border bg-subtle/40 px-3 py-2 text-xs text-muted">
                This scorecard is submitted and locked. Only HR can reopen it if an update is needed.
              </div>
            )}
            {!isLocked && target.my_reopen_reason && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                Reopened by HR: {target.my_reopen_reason}
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <FormSelect label="Technical" disabled={isLocked} value={tech} onChange={(e) => setTech(e.target.value)} options={ratings} />
              <FormSelect label="Communication" disabled={isLocked} value={comm} onChange={(e) => setComm(e.target.value)} options={ratings} />
              <FormSelect label="Problem Solving" disabled={isLocked} value={prob} onChange={(e) => setProb(e.target.value)} options={ratings} />
              <FormSelect label="Culture Fit" disabled={isLocked} value={culture} onChange={(e) => setCulture(e.target.value)} options={ratings} />
              <FormSelect label="Overall Rating" disabled={isLocked} value={overall} onChange={(e) => setOverall(e.target.value)} options={ratings} />
              <FormSelect
                label="Result (Pass / Fail)"
                disabled={isLocked}
                value={passFail}
                onChange={(e) => setPassFail(e.target.value as 'PASS' | 'FAIL')}
                options={[
                  { label: 'PASS', value: 'PASS' },
                  { label: 'FAIL', value: 'FAIL' },
                ]}
              />
              <FormSelect
                label="Decision Recommendation"
                disabled={isLocked}
                value={decisionRec}
                onChange={(e) => {
                  const val = e.target.value as typeof decisionRec;
                  setDecisionRec(val);
                  if (val === 'REJECT') { setRec('NO_HIRE'); setPassFail('FAIL'); }
                  else if (val === 'FURTHER_ROUND') { setRec('HOLD'); }
                  else { setRec('HIRE'); setPassFail('PASS'); }
                }}
                options={[
                  { label: 'Select', value: 'SELECT' },
                  { label: 'Further Round', value: 'FURTHER_ROUND' },
                  { label: 'Reject', value: 'REJECT' },
                ]}
              />
              <FormSelect
                label="Hiring Rating"
                disabled={isLocked}
                value={rec}
                onChange={(e) => setRec(e.target.value as typeof rec)}
                options={[
                  { label: 'Strong Hire', value: 'STRONG_HIRE' },
                  { label: 'Hire', value: 'HIRE' },
                  { label: 'Hold', value: 'HOLD' },
                  { label: 'No Hire', value: 'NO_HIRE' },
                ]}
              />
            </div>
            <FormInput label="Strengths" disabled={isLocked} value={strengths} onChange={(e) => setStrengths(e.target.value)} placeholder="Key positive signals" />
            <FormInput label="Concerns" disabled={isLocked} value={concerns} onChange={(e) => setConcerns(e.target.value)} placeholder="Areas to probe or gaps" />
            <FormInput label="Additional Comments" disabled={isLocked} value={comments} onChange={(e) => setComments(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setTarget(null)}>{isLocked ? 'Close' : 'Cancel'}</Button>
              {!isLocked && <Button type="submit" variant="secondary" isLoading={busy}>Submit & Lock Scorecard</Button>}
            </div>
          </form>
        </div>
        );
      })()}
    </div>
  );
}
