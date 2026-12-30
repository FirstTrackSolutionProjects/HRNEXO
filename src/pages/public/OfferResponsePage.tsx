import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  IndianRupee,
  MapPin,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Button, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { ApiError, publicOfferApi } from '@/lib/api';
import type { PublicOfferPortalResponse } from '@/types';
import { formatDate, formatINR } from '@/utils/format';

export function OfferResponsePage() {
  const { token = '' } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicOfferPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!token) {
      setError('Invalid offer link.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await publicOfferApi.get(token);
      setData(res);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to load offer details.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRespond = async (accepted: boolean) => {
    setActionErr(null);
    setNotice(null);
    if (!accepted && !showDeclineBox) {
      setShowDeclineBox(true);
      return;
    }
    if (!accepted && !declineReason.trim()) {
      setActionErr('Please share a brief reason for declining.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await publicOfferApi.respond(token, {
        accepted,
        decline_reason: accepted ? undefined : declineReason.trim(),
      });
      setNotice(
        accepted
          ? 'Offer accepted! HR has been notified and will initiate your onboarding shortly.'
          : 'Offer declined. Your response has been recorded.',
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              offer: {
                ...prev.offer,
                status: res.status,
                responded_at: res.responded_at,
                already_responded: true,
                can_respond: false,
                decline_reason: accepted ? null : declineReason.trim(),
              },
            }
          : prev,
      );
      setShowDeclineBox(false);
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : 'Unable to submit response');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg px-4 py-12">
        <div className="mx-auto max-w-2xl space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4">
        <Card className="w-full max-w-lg p-6 text-center">
          <EmptyState
            icon={<AlertCircle size={22} />}
            title="Offer link unavailable"
            description={error ?? 'This offer link is invalid, already used, or has expired. Please contact HR for a fresh link.'}
          />
          <div className="mt-4">
            <Link to="/login" className="text-sm font-medium text-brand hover:underline">
              Go to HR Nexo Login
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const { company, offer } = data;
  const breakdownEntries = offer.salary_structure
    ? Object.entries(offer.salary_structure).filter(([, v]) => v !== null && v !== undefined && String(v) !== '')
    : [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white px-4 py-10 text-ink">
      <div className="mx-auto max-w-2xl space-y-5">
        <Card className="border-brand/20 bg-surface p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-brand-tint px-3 py-1 text-xs font-semibold text-brand">
                <Building2 size={13} /> {company.name}
              </div>
              <h1 className="mt-3 text-xl font-bold text-ink">Employment Offer</h1>
              <p className="mt-1 text-sm text-ink-soft">
                Prepared for <span className="font-semibold text-ink">{offer.candidate_name}</span>
              </p>
            </div>
            <StatusBadge tone={offer.status === 'ACCEPTED' ? 'success' : offer.status === 'DECLINED' || offer.status === 'EXPIRED' ? 'error' : 'info'}>
              {offer.status}
            </StatusBadge>
          </div>
          {notice && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {notice}
            </div>
          )}
          {actionErr && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              {actionErr}
            </div>
          )}

          <div className="mt-5 grid gap-3 rounded-xl border border-line bg-slate-50/70 p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-sm">
              <Briefcase size={16} className="mt-0.5 text-brand" />
              <div>
                <div className="text-xs text-ink-mute">Role & Department</div>
                <div className="font-semibold text-ink">
                  {offer.designation_title ?? offer.job_title}
                </div>
                <div className="text-xs text-ink-soft">
                  {offer.job_code} {offer.department_name ? `• ${offer.department_name}` : ''}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <IndianRupee size={16} className="mt-0.5 text-brand" />
              <div>
                <div className="text-xs text-ink-mute">Offered Annual CTC</div>
                <div className="text-base font-bold text-ink">{formatINR(offer.offered_ctc)}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <Calendar size={16} className="mt-0.5 text-brand" />
              <div>
                <div className="text-xs text-ink-mute">Proposed Joining Date</div>
                <div className="font-medium text-ink">{formatDate(offer.joining_date)}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <Clock size={16} className="mt-0.5 text-brand" />
              <div>
                <div className="text-xs text-ink-mute">Offer Valid Until</div>
                <div className="font-medium text-ink">
                  {offer.expiry_date ? formatDate(offer.expiry_date) : 'Open until response'}
                </div>
              </div>
            </div>
            {company.location ? (
              <div className="flex items-start gap-2.5 text-sm sm:col-span-2">
                <MapPin size={16} className="mt-0.5 text-brand" />
                <div>
                  <div className="text-xs text-ink-mute">Company Location</div>
                  <div className="text-ink-soft">{company.location}</div>
                </div>
              </div>
            ) : null}
          </div>

          {breakdownEntries.length > 0 ? (
            <div className="mt-4 rounded-xl border border-line bg-white p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-mute">
                Compensation Breakdown
              </h2>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {breakdownEntries.map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                    <span className="capitalize text-ink-soft">{key.replace(/_/g, ' ')}</span>
                    <span className="font-semibold text-ink">
                      {typeof val === 'number' ? formatINR(val) : String(val)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {offer.remarks ? (
            <div className="mt-4 rounded-xl border border-line bg-amber-50/50 p-3 text-xs text-ink-soft">
              <span className="font-semibold text-ink">HR Notes: </span>
              {offer.remarks}
            </div>
          ) : null}

          <div className="mt-6 border-t border-line pt-5">
            {offer.status === 'ACCEPTED' ? (
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Offer Accepted</p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    Accepted on {offer.responded_at ? formatDate(offer.responded_at) : 'file'}. HR will activate your employee onboarding account shortly.
                  </p>
                </div>
              </div>
            ) : offer.status === 'DECLINED' ? (
              <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                <XCircle size={20} className="mt-0.5 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold">Offer Declined</p>
                  {offer.decline_reason ? (
                    <p className="mt-0.5 text-xs text-rose-800">Reason: {offer.decline_reason}</p>
                  ) : null}
                </div>
              </div>
            ) : offer.is_expired || !offer.can_respond ? (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <AlertCircle size={20} className="mt-0.5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">
                    {offer.is_expired ? 'This offer has expired' : `Offer status is ${offer.status}`}
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    Please reach out to the {company.name} HR team if you need an updated offer link.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs text-ink-mute">
                  <ShieldCheck size={14} className="text-brand" />
                  Single-use secure offer link. Responding will permanently record your decision.
                </div>
                {showDeclineBox ? (
                  <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/40 p-3">
                    <label className="block text-xs font-medium text-ink">
                      Reason for declining this offer
                    </label>
                    <textarea
                      rows={3}
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      placeholder="Please let HR know why you are declining..."
                      className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <Button
                    variant="secondary"
                    disabled={submitting}
                    onClick={() => void handleRespond(false)}
                    leftIcon={<XCircle size={15} />}
                  >
                    {showDeclineBox ? 'Confirm Decline' : 'Decline Offer'}
                  </Button>
                  <Button
                    variant="primary"
                    loading={submitting}
                    onClick={() => void handleRespond(true)}
                    leftIcon={<CheckCircle2 size={15} />}
                  >
                    Accept Offer
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
