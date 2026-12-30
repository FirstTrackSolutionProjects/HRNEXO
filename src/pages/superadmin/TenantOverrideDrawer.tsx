import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Clock, RotateCcw, Shield } from 'lucide-react';
import { Button, FormInput, FormSelect, Skeleton, SlideOverDrawer, StatusBadge } from '@/components/ui';
import { PLAN_FEATURES } from '@/constants/features';
import { ApiError, superadminApi } from '@/lib/api';
import type { FeatureCode, FeatureRow, PlanCode, SuperadminTenantDetail } from '@/types';
import { formatDate } from '@/utils/format';

interface TenantOverrideDrawerProps {
  tenantId: number | null;
  onClose: () => void;
  onUpdated: () => void;
}

export function TenantOverrideDrawer({ tenantId, onClose, onUpdated }: TenantOverrideDrawerProps) {
  const [detail, setDetail] = useState<SuperadminTenantDetail | null>(null);
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [planCode, setPlanCode] = useState<PlanCode>('BASIC');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [overrideReason, setOverrideReason] = useState('');
  const [limitInputs, setLimitInputs] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setError(null);
    try {
      const [d, fList] = await Promise.all([superadminApi.tenantDetail(tenantId), superadminApi.features()]);
      setDetail(d);
      setFeatures(fList);
      setPlanCode(d.tenant.plan_code);
      setBillingCycle(d.subscription?.billing_cycle ?? 'MONTHLY');
      const nextLimits: Record<string, string> = {};
      d.feature_overrides.forEach((o) => {
        if (o.limit_value !== null && o.limit_value !== undefined) {
          nextLimits[o.code] = String(o.limit_value);
        }
      });
      setLimitInputs(nextLimits);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load tenant details.');
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (tenantId) load();
    else setDetail(null);
  }, [tenantId, load]);

  const handlePlanSave = async () => {
    if (!tenantId) return;
    setSavingKey('plan');
    setError(null);
    try {
      await superadminApi.changeTenantPlan(tenantId, planCode, billingCycle);
      await load();
      onUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update plan.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleOverride = async (code: string, isEnabled: boolean) => {
    if (!tenantId) return;
    setSavingKey(code);
    setError(null);
    const rawLimit = limitInputs[code]?.trim();
    const limit_value = rawLimit ? Number(rawLimit) : null;
    try {
      await superadminApi.setTenantFeatureOverride(tenantId, code, {
        is_enabled: isEnabled,
        limit_value: Number.isFinite(limit_value) ? limit_value : null,
        reason: overrideReason.trim() || undefined,
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save feature override.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleResetOverride = async (code: string) => {
    if (!tenantId) return;
    setSavingKey(code);
    setError(null);
    try {
      await superadminApi.deleteTenantFeatureOverride(tenantId, code);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove feature override.');
    } finally {
      setSavingKey(null);
    }
  };

  const overrideMap = new Map(detail?.feature_overrides.map((o) => [o.code, o]) ?? []);
  const planDefaults = new Set<string>(detail ? PLAN_FEATURES[detail.tenant.plan_code] ?? [] : []);

  return (
    <SlideOverDrawer
      open={Boolean(tenantId)}
      onClose={onClose}
      width={540}
      title={detail ? detail.tenant.name : 'Tenant Configuration'}
      subtitle={detail ? `${detail.tenant.subdomain}.hrnexo.app · #${detail.tenant.id}` : 'Loading tenant…'}
    >
      {loading && !detail ? (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-3.5 py-2.5 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {detail && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-border dark:border-gray-800 p-3">
                  <p className="text-[11px] text-muted">Users</p>
                  <p className="mt-1 text-lg font-semibold font-mono">{detail.counts.users}</p>
                </div>
                <div className="rounded-xl border border-border dark:border-gray-800 p-3">
                  <p className="text-[11px] text-muted">Employees</p>
                  <p className="mt-1 text-lg font-semibold font-mono">{detail.counts.employees}</p>
                </div>
                <div className="rounded-xl border border-border dark:border-gray-800 p-3">
                  <p className="text-[11px] text-muted">Partners</p>
                  <p className="mt-1 text-lg font-semibold font-mono">{detail.counts.partners}</p>
                </div>
              </div>

              <section className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold">Plan & Subscription</h4>
                  <StatusBadge tone={detail.subscription?.status === 'ACTIVE' ? 'success' : 'warning'}>
                    {detail.subscription?.status ?? 'TRIAL'}
                  </StatusBadge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormSelect
                    label="Plan"
                    value={planCode}
                    onChange={(e) => setPlanCode(e.target.value as PlanCode)}
                    options={[
                      { label: 'BASIC', value: 'BASIC' },
                      { label: 'PRO', value: 'PRO' },
                      { label: 'ENTERPRISE', value: 'ENTERPRISE' },
                    ]}
                  />
                  <FormSelect
                    label="Billing Cycle"
                    value={billingCycle}
                    onChange={(e) => setBillingCycle(e.target.value as 'MONTHLY' | 'YEARLY')}
                    options={[
                      { label: 'Monthly', value: 'MONTHLY' },
                      { label: 'Yearly', value: 'YEARLY' },
                    ]}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-muted">
                    Period ends: <span className="font-mono">{formatDate(detail.subscription?.current_period_end)}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={savingKey === 'plan'}
                    onClick={handlePlanSave}
                  >
                    Update Plan
                  </Button>
                </div>
              </section>

              <section className="space-y-3">
                <div className="rounded-xl border border-brand-100 bg-brand-50/70 dark:border-brand-800 dark:bg-brand-900/20 px-3.5 py-2.5 flex items-start gap-2 text-xs text-brand-800 dark:text-brand-200">
                  <Clock size={15} className="shrink-0 mt-0.5" />
                  <span>
                    <strong>30s cache notice:</strong> Plan and feature overrides invalidate immediately on this node,
                    and propagate across workers within the 30-second entitlement cache TTL.
                  </span>
                </div>

                <FormInput
                  label="Override Reason (optional)"
                  placeholder="e.g. Custom enterprise trial unlock"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                />

                <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl overflow-hidden">
                  {features.map((f) => {
                    const ov = overrideMap.get(f.code);
                    const planHas = planDefaults.has(f.code as FeatureCode);
                    const effective = ov ? Boolean(ov.is_enabled) : planHas;

                    return (
                      <div key={f.code} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-primary dark:text-gray-100 truncate">{f.name}</p>
                            {ov && <StatusBadge tone="accent">Override</StatusBadge>}
                          </div>
                          <p className="text-[11px] font-mono text-muted truncate">
                            {f.code} · Plan default: {planHas ? 'ON' : 'OFF'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min={0}
                            placeholder="Limit"
                            aria-label={`${f.name} limit`}
                            value={limitInputs[f.code] ?? ''}
                            onChange={(e) => setLimitInputs((prev) => ({ ...prev, [f.code]: e.target.value }))}
                            className="w-20 h-8 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 px-2 text-xs font-mono text-primary dark:text-gray-100"
                          />
                          <Button
                            size="sm"
                            variant={effective ? 'secondary' : 'outline'}
                            isLoading={savingKey === f.code}
                            onClick={() => handleOverride(f.code, !effective)}
                          >
                            {effective ? 'Enabled' : 'Disabled'}
                          </Button>
                          {ov && (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Reset to plan default"
                              disabled={savingKey === f.code}
                              onClick={() => handleResetOverride(f.code)}
                            >
                              <RotateCcw size={13} />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {detail.admins.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted flex items-center gap-1.5">
                    <Shield size={13} /> Company Admins
                  </h4>
                  <div className="space-y-2">
                    {detail.admins.map((a) => (
                      <div key={a.id} className="rounded-lg border border-border dark:border-gray-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-primary dark:text-gray-100">{a.full_name}</p>
                          <p className="text-muted font-mono">{a.email}</p>
                        </div>
                        <StatusBadge tone={a.is_active ? 'success' : 'error'}>
                          {a.is_active ? 'Active' : 'Inactive'}
                        </StatusBadge>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </SlideOverDrawer>
  );
}
