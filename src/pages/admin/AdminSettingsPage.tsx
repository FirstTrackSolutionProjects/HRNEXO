import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Check, CheckCircle2, Copy, ExternalLink, Globe, Lock, Mail, RotateCw, Save, Send, Sliders } from 'lucide-react';
import { Button, Card, FormInput, Skeleton, StatusBadge } from '@/components/ui';
import { ApiError, companyApi } from '@/lib/api';
import { hrRecruitmentApi } from '@/lib/hrApi';
import type { CompanySettingsData, EmailHealthData, EmailLogRow, JobRequisitionRow, TenantSubscriptionDetail } from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';

export function AdminSettingsPage() {
  const [form, setForm] = useState<Partial<CompanySettingsData>>({});
  const [tenantName, setTenantName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [sub, setSub] = useState<TenantSubscriptionDetail | null>(null);
  const [emailHealth, setEmailHealth] = useState<EmailHealthData | null>(null);
  const [emailLogs, setEmailLogs] = useState<EmailLogRow[]>([]);
  const [openJobs, setOpenJobs] = useState<JobRequisitionRow[]>([]);
  const [pubBusyId, setPubBusyId] = useState<number | null>(null);
  const [copiedCareersUrl, setCopiedCareersUrl] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [retryingEmailId, setRetryingEmailId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, subRes, eh, el, jobsRes] = await Promise.all([
        companyApi.settings(),
        companyApi.subscription(),
        companyApi.emailHealth().catch(() => null),
        companyApi.emailLogs({ page: 1, limit: 10 }).catch(() => null),
        hrRecruitmentApi.jobs({ status: 'OPEN', limit: 50 }).catch(() => null),
      ]);
      setTenantName(settingsRes.tenant.name);
      setSubdomain(settingsRes.tenant.subdomain);
      setForm(settingsRes.settings ?? {});
      setSub(subRes);
      if (eh) setEmailHealth(eh);
      if (el) setEmailLogs(el.data);
      if (jobsRes) setOpenJobs(jobsRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setField = <K extends keyof CompanySettingsData>(key: K, value: CompanySettingsData[K]) => {
    setSavedMsg(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const payload: Partial<CompanySettingsData> = {};
      const strKeys = [
        'legal_name',
        'registered_address',
        'city',
        'state',
        'postal_code',
        'country',
        'contact_email',
        'contact_phone',
        'website',
        'gst_number',
        'pan_number',
        'tan_number',
        'pf_registration_no',
        'esi_registration_no',
        'timezone',
        'currency',
        'logo_path',
        'letterhead_path',
        'signatory_name',
        'signatory_title',
      ] as const;

      strKeys.forEach((k) => {
        const v = form[k];
        if (typeof v === 'string' && v.trim() !== '') {
          (payload as Record<string, unknown>)[k] = v.trim();
        }
      });
      if (form.financial_year_start_month != null) payload.financial_year_start_month = Number(form.financial_year_start_month);
      if (form.payroll_cutoff_day != null) payload.payroll_cutoff_day = Number(form.payroll_cutoff_day);
      if (form.default_notice_period_days != null) payload.default_notice_period_days = Number(form.default_notice_period_days);
      if (form.careers_enabled !== undefined) payload.careers_enabled = Boolean(Number(form.careers_enabled));
      if (form.careers_show_openings_count !== undefined) payload.careers_show_openings_count = Boolean(Number(form.careers_show_openings_count));
      if (typeof form.careers_tagline === 'string') payload.careers_tagline = form.careers_tagline.trim() || null;
      if (typeof form.careers_intro === 'string') payload.careers_intro = form.careers_intro.trim() || null;

      const updated = await companyApi.updateSettings(payload);
      setForm(updated);
      setSavedMsg('Company settings and statutory details saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save company settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const maxEmp = sub?.plan?.max_employees;
  const empUsed = sub?.usage.employees ?? 0;
  const empPct = maxEmp ? Math.min(100, Math.round((empUsed / maxEmp) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Company Settings & Subscription</h1>
        <p className="text-sm text-muted mt-0.5">
          Statutory IDs, letterhead configuration, and plan entitlements for {tenantName} ({subdomain}.hrnexo.app).
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {savedMsg && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:border-success-700/60 dark:bg-success-700/20 px-4 py-3 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} /> <span>{savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-6">
        <Card title="Organization & Statutory Configuration" subtitle="Used on generated PDF letters, payslips, and compliance summaries">
          <form onSubmit={handleSave} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormInput label="Legal Entity Name" value={form.legal_name ?? ''} onChange={(e) => setField('legal_name', e.target.value)} />
              <FormInput label="Contact Email" type="email" value={form.contact_email ?? ''} onChange={(e) => setField('contact_email', e.target.value)} />
              <FormInput label="Contact Phone" value={form.contact_phone ?? ''} onChange={(e) => setField('contact_phone', e.target.value)} />
              <FormInput label="Website" value={form.website ?? ''} onChange={(e) => setField('website', e.target.value)} />
              <FormInput label="Registered Address" value={form.registered_address ?? ''} onChange={(e) => setField('registered_address', e.target.value)} className="sm:col-span-2" />
              <FormInput label="City" value={form.city ?? ''} onChange={(e) => setField('city', e.target.value)} />
              <FormInput label="State" value={form.state ?? ''} onChange={(e) => setField('state', e.target.value)} />
              <FormInput label="Postal Code" value={form.postal_code ?? ''} onChange={(e) => setField('postal_code', e.target.value)} />
              <FormInput label="Country (ISO-2)" maxLength={2} value={form.country ?? 'IN'} onChange={(e) => setField('country', e.target.value.toUpperCase())} className="font-mono" />
            </div>

            <div className="pt-4 border-t border-border dark:border-gray-800">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted mb-3">Statutory Registrations</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormInput label="GSTIN" value={form.gst_number ?? ''} onChange={(e) => setField('gst_number', e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="PAN" value={form.pan_number ?? ''} onChange={(e) => setField('pan_number', e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="TAN" value={form.tan_number ?? ''} onChange={(e) => setField('tan_number', e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="PF Registration No." value={form.pf_registration_no ?? ''} onChange={(e) => setField('pf_registration_no', e.target.value)} className="font-mono" />
                <FormInput label="ESI Registration No." value={form.esi_registration_no ?? ''} onChange={(e) => setField('esi_registration_no', e.target.value)} className="font-mono" />
              </div>
            </div>

            <div className="pt-4 border-t border-border dark:border-gray-800">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted mb-3">Payroll, Timezone & Letterhead</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormInput label="Timezone" value={form.timezone ?? 'Asia/Kolkata'} onChange={(e) => setField('timezone', e.target.value)} className="font-mono" />
                <FormInput label="Currency" maxLength={3} value={form.currency ?? 'INR'} onChange={(e) => setField('currency', e.target.value.toUpperCase())} className="font-mono" />
                <FormInput label="Default Notice (days)" type="number" min={0} max={365} value={String(form.default_notice_period_days ?? 30)} onChange={(e) => setField('default_notice_period_days', Number(e.target.value))} />
                <FormInput label="Payroll Cutoff Day" type="number" min={1} max={31} value={String(form.payroll_cutoff_day ?? 25)} onChange={(e) => setField('payroll_cutoff_day', Number(e.target.value))} />
                <FormInput label="FY Start Month (1-12)" type="number" min={1} max={12} value={String(form.financial_year_start_month ?? 4)} onChange={(e) => setField('financial_year_start_month', Number(e.target.value))} />
                <FormInput label="Signatory Name" value={form.signatory_name ?? ''} onChange={(e) => setField('signatory_name', e.target.value)} />
                <FormInput label="Signatory Title" value={form.signatory_title ?? ''} onChange={(e) => setField('signatory_title', e.target.value)} />
                <FormInput label="Logo Path / URL" value={form.logo_path ?? ''} onChange={(e) => setField('logo_path', e.target.value)} />
                <FormInput label="Letterhead Path / URL" value={form.letterhead_path ?? ''} onChange={(e) => setField('letterhead_path', e.target.value)} />
              </div>
            </div>

            <div className="pt-4 border-t border-border dark:border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted flex items-center gap-1.5">
                  <Globe size={13} /> Optional Public Careers Page
                </h4>
                <StatusBadge tone={Number(form.careers_enabled) === 1 ? 'success' : 'neutral'}>
                  {Number(form.careers_enabled) === 1 ? 'Enabled' : 'Inactive (Default)'}
                </StatusBadge>
              </div>
              <div className="flex flex-wrap gap-6 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(Number(form.careers_enabled))}
                    onChange={(e) => setField('careers_enabled', e.target.checked)}
                  />
                  <span>Enable public `/careers/{subdomain}` portal</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.careers_show_openings_count === undefined ? true : Boolean(Number(form.careers_show_openings_count))}
                    onChange={(e) => setField('careers_show_openings_count', e.target.checked)}
                  />
                  <span>Show remaining openings count publicly</span>
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <FormInput label="Careers Headline / Tagline" value={form.careers_tagline ?? ''} onChange={(e) => setField('careers_tagline', e.target.value)} placeholder="Join our growing engineering & operations team" />
                <div>
                  <label className="block text-xs font-medium text-primary dark:text-gray-200 mb-1">Company Introduction (Public Careers Banner)</label>
                  <textarea
                    rows={3}
                    value={form.careers_intro ?? ''}
                    onChange={(e) => setField('careers_intro', e.target.value)}
                    placeholder="Share your mission, culture, and benefits with prospective candidates..."
                    className="w-full rounded-lg border border-border dark:border-gray-700 bg-surface dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="rounded-lg border border-border dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/40 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="text-muted">Public Careers URL</p>
                    <p className="font-mono text-brand-600 dark:text-brand-300 mt-0.5">{window.location.origin}/careers/{subdomain}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={copiedCareersUrl ? <Check size={12} /> : <Copy size={12} />}
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${window.location.origin}/careers/${subdomain}`);
                        setCopiedCareersUrl(true);
                        setTimeout(() => setCopiedCareersUrl(false), 2000);
                      }}
                    >
                      {copiedCareersUrl ? 'Copied' : 'Copy URL'}
                    </Button>
                    {Number(form.careers_enabled) === 1 && (
                      <a
                        href={`/careers/${subdomain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 font-medium"
                      >
                        Open Page <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-muted uppercase tracking-wide">Job Publishing Management ({openJobs.length} OPEN)</p>
                  {openJobs.length === 0 ? (
                    <p className="text-xs text-muted">No OPEN jobs yet. Approve or open requisitions to manage public visibility.</p>
                  ) : (
                    <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl text-xs">
                      {openJobs.map((j) => (
                        <div key={j.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-medium text-primary dark:text-gray-100">{j.title} <span className="font-mono text-muted">({j.job_code})</span></p>
                            <p className="text-[11px] text-muted">
                              {j.department_name ?? 'General'} · {j.work_location ?? 'Remote'} · <span className="font-mono">{j.applications_count ?? 0}/{j.max_applications ?? 200} applied</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {j.apply_token && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(`${window.location.origin}/apply/${j.apply_token}`);
                                }}
                                leftIcon={<Copy size={12} />}
                              >
                                Copy Link
                              </Button>
                            )}
                            <StatusBadge tone={j.is_published ? 'brand' : 'neutral'}>{j.is_published ? 'Published' : 'Internal Only'}</StatusBadge>
                            <Button
                              size="sm"
                              variant={j.is_published ? 'outline' : 'secondary'}
                              isLoading={pubBusyId === j.id}
                              onClick={async () => {
                                setPubBusyId(j.id);
                                setError(null);
                                try {
                                  await hrRecruitmentApi.publishJob(j.id, !j.is_published);
                                  await load();
                                } catch (err) {
                                  setError(err instanceof ApiError ? err.message : 'Unable to update job publication.');
                                } finally {
                                  setPubBusyId(null);
                                }
                              }}
                            >
                              {j.is_published ? 'Unpublish' : 'Publish'}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="secondary" isLoading={saving} leftIcon={<Save size={15} />}>
                Save Settings
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card
            title="Current Subscription"
            subtitle={sub?.plan ? `${sub.plan.name} (${sub.plan.code})` : 'Plan overview'}
            action={
              <StatusBadge tone={sub?.subscription?.status === 'ACTIVE' ? 'success' : 'warning'}>
                {sub?.subscription?.status ?? 'TRIAL'}
              </StatusBadge>
            }
          >
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-muted">Active Employees</span>
                  <span className="font-mono font-semibold">
                    {empUsed} / {maxEmp ?? '∞'}
                  </span>
                </div>
                {maxEmp && (
                  <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div className={`h-full rounded-full ${empPct > 90 ? 'bg-error' : 'bg-brand-500'}`} style={{ width: `${empPct}%` }} />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">HR Accounts</span>
                <span className="font-mono font-semibold">
                  {sub?.usage.hr_users ?? 0} / {sub?.plan?.max_hr_users ?? '∞'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Billing Cycle</span>
                <span className="font-mono">{sub?.subscription?.billing_cycle ?? 'MONTHLY'}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Period Ends</span>
                <span className="font-mono">{formatDate(sub?.subscription?.current_period_end)}</span>
              </div>
            </div>
          </Card>

          <Card title="Plan Features" subtitle="Includes any per-tenant overrides" action={<Sliders size={15} className="text-muted" />}>
            <div className="space-y-2">
              {(sub?.features ?? []).map((f) => {
                const on = Boolean(Number(f.enabled));
                return (
                  <div key={f.code} className="flex items-center justify-between text-xs py-1">
                    <span className={on ? 'text-primary dark:text-gray-100 font-medium' : 'text-muted'}>{f.name}</span>
                    {on ? (
                      <span className="inline-flex items-center gap-1 text-success-600 dark:text-success-100 font-medium">
                        <Check size={13} /> Enabled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Lock size={12} /> Locked
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {emailHealth && (
            <Card
              title="Email Delivery Health"
              subtitle={`Driver mode: ${emailHealth.transport.mode}${emailHealth.transport.host ? ` (${emailHealth.transport.host}:${emailHealth.transport.port})` : ''}`}
              action={<Mail size={15} className="text-muted" />}
            >
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted">SMTP Provider Status</span>
                  <StatusBadge tone={emailHealth.transport.smtp_ok ? 'success' : emailHealth.transport.configured ? 'error' : 'warning'}>
                    {emailHealth.transport.smtp_ok ? 'Verified SMTP' : emailHealth.transport.configured ? 'Auth/Connect Error' : 'DEV_LOG Only'}
                  </StatusBadge>
                </div>
                <p className="text-[11px] text-muted">{emailHealth.transport.limitation}</p>
                <div className="grid grid-cols-3 gap-2 font-mono text-center pt-1">
                  <div className="rounded-lg border border-border dark:border-gray-800 p-2">
                    <p className="text-base font-semibold">{emailHealth.stats.queued}</p>
                    <p className="text-[10px] text-muted font-sans">Queued</p>
                  </div>
                  <div className="rounded-lg border border-border dark:border-gray-800 p-2">
                    <p className="text-base font-semibold text-success">{emailHealth.stats.sent}</p>
                    <p className="text-[10px] text-muted font-sans">Sent ({emailHealth.stats.sent_smtp} SMTP)</p>
                  </div>
                  <div className="rounded-lg border border-border dark:border-gray-800 p-2">
                    <p className="text-base font-semibold text-error">{emailHealth.stats.failed}</p>
                    <p className="text-[10px] text-muted font-sans">Failed</p>
                  </div>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!testEmailTo.trim()) return;
                    setTestingEmail(true);
                    setError(null);
                    setSavedMsg(null);
                    try {
                      const out = await companyApi.testEmail(testEmailTo.trim());
                      setSavedMsg(`Test email #${out.email_id} processed (${out.record.status} via ${out.record.delivery_mode ?? 'QUEUE'}).`);
                      await load();
                    } catch (err) {
                      setError(err instanceof ApiError ? err.message : 'Test email failed.');
                    } finally {
                      setTestingEmail(false);
                    }
                  }}
                  className="flex gap-2 pt-2 border-t border-border dark:border-gray-800"
                >
                  <FormInput type="email" required placeholder="Send test email to..." value={testEmailTo} onChange={(e) => setTestEmailTo(e.target.value)} />
                  <Button type="submit" size="sm" variant="outline" isLoading={testingEmail} leftIcon={<Send size={12} />}>
                    Test
                  </Button>
                </form>
                {emailLogs.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-border dark:border-gray-800 max-h-48 overflow-y-auto">
                    <p className="font-semibold text-muted">Recent Email Activity</p>
                    {emailLogs.map((l) => (
                      <div key={l.id} className="flex items-center justify-between gap-2 py-1 border-b border-border/50 dark:border-gray-800/50 last:border-0">
                        <div className="min-w-0">
                          <p className="font-mono truncate">{l.to_email} · {l.template_key}</p>
                          <p className="text-[10px] text-muted truncate">{formatDateTime(l.sent_at ?? l.created_at)}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <StatusBadge tone={l.status === 'SENT' ? 'success' : l.status === 'FAILED' ? 'error' : 'warning'}>{l.status}</StatusBadge>
                          {l.status === 'FAILED' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              isLoading={retryingEmailId === l.id}
                              onClick={async () => {
                                setRetryingEmailId(l.id);
                                await companyApi.retryEmail(l.id);
                                await load();
                                setRetryingEmailId(null);
                              }}
                            >
                              <RotateCw size={12} />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
