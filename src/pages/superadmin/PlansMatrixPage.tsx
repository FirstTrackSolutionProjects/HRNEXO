import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Save } from 'lucide-react';
import { Button, Card, FormInput, Skeleton, StatusBadge } from '@/components/ui';
import { ApiError, superadminApi } from '@/lib/api';
import type { FeatureRow, PlanRow } from '@/types';
import { formatINR } from '@/utils/format';

export function PlansMatrixPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [matrix, setMatrix] = useState<Record<number, Set<string>>>({});
  const [limits, setLimits] = useState<Record<number, { max_employees: string; max_hr_users: string; price_monthly: string; price_yearly: string }>>({});

  const [loading, setLoading] = useState(true);
  const [savingPlanId, setSavingPlanId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [planRows, featureRows] = await Promise.all([superadminApi.plans(), superadminApi.features()]);
      setPlans(planRows);
      setFeatures(featureRows);

      const m: Record<number, Set<string>> = {};
      const lim: typeof limits = {};
      planRows.forEach((p) => {
        m[p.id] = new Set(p.features.map((f) => f.code));
        lim[p.id] = {
          max_employees: p.max_employees != null ? String(p.max_employees) : '',
          max_hr_users: p.max_hr_users != null ? String(p.max_hr_users) : '',
          price_monthly: String(p.price_monthly ?? 0),
          price_yearly: String(p.price_yearly ?? 0),
        };
      });
      setMatrix(m);
      setLimits(lim);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load plans and features.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleCell = (planId: number, code: string) => {
    setSavedMsg(null);
    setMatrix((prev) => {
      const next = new Set(prev[planId] ?? []);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return { ...prev, [planId]: next };
    });
  };

  const savePlan = async (plan: PlanRow) => {
    setSavingPlanId(plan.id);
    setError(null);
    setSavedMsg(null);
    try {
      const lim = limits[plan.id];
      const codes = Array.from(matrix[plan.id] ?? []);
      await Promise.all([
        superadminApi.updatePlan(plan.id, {
          price_monthly: Number(lim.price_monthly || 0),
          price_yearly: Number(lim.price_yearly || 0),
          max_employees: lim.max_employees.trim() === '' ? null : Number(lim.max_employees),
          max_hr_users: lim.max_hr_users.trim() === '' ? null : Number(lim.max_hr_users),
        }),
        superadminApi.replacePlanFeatures(
          plan.id,
          codes.map((code) => ({ code })),
        ),
      ]);
      setSavedMsg(`Saved ${plan.name} (${plan.code}) pricing, limits, and ${codes.length} features.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save plan changes.');
    } finally {
      setSavingPlanId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Plans & Feature Matrix</h1>
        <p className="text-sm text-muted mt-0.5">
          Configure pricing, employee/HR seat limits, and the 14 gated features across Basic, Pro, and Enterprise.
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

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((p) => {
              const lim = limits[p.id] ?? { max_employees: '', max_hr_users: '', price_monthly: '0', price_yearly: '0' };
              const featureCount = matrix[p.id]?.size ?? 0;
              return (
                <Card
                  key={p.id}
                  title={`${p.name} (${p.code})`}
                  subtitle={`${featureCount} of ${features.length} features enabled`}
                  action={
                    <StatusBadge tone={p.code === 'ENTERPRISE' ? 'accent' : p.code === 'PRO' ? 'brand' : 'neutral'}>
                      {formatINR(lim.price_monthly)}/mo
                    </StatusBadge>
                  }
                >
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <FormInput
                        label="Monthly (INR)"
                        type="number"
                        min={0}
                        value={lim.price_monthly}
                        onChange={(e) =>
                          setLimits((prev) => ({ ...prev, [p.id]: { ...lim, price_monthly: e.target.value } }))
                        }
                      />
                      <FormInput
                        label="Yearly (INR)"
                        type="number"
                        min={0}
                        value={lim.price_yearly}
                        onChange={(e) =>
                          setLimits((prev) => ({ ...prev, [p.id]: { ...lim, price_yearly: e.target.value } }))
                        }
                      />
                      <FormInput
                        label="Max Employees"
                        type="number"
                        min={1}
                        placeholder="Unlimited"
                        value={lim.max_employees}
                        onChange={(e) =>
                          setLimits((prev) => ({ ...prev, [p.id]: { ...lim, max_employees: e.target.value } }))
                        }
                      />
                      <FormInput
                        label="Max HR Users"
                        type="number"
                        min={1}
                        placeholder="Unlimited"
                        value={lim.max_hr_users}
                        onChange={(e) =>
                          setLimits((prev) => ({ ...prev, [p.id]: { ...lim, max_hr_users: e.target.value } }))
                        }
                      />
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      leftIcon={<Save size={14} />}
                      isLoading={savingPlanId === p.id}
                      onClick={() => savePlan(p)}
                    >
                      Save {p.name}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card padded={false} title="Feature Entitlement Matrix" subtitle="Toggle features per plan, then click Save on the plan card above">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border dark:border-gray-800">
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                      Feature
                    </th>
                    {plans.map((p) => (
                      <th
                        key={p.id}
                        className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted"
                      >
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 dark:divide-gray-800/60">
                  {features.map((f) => (
                    <tr key={f.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                      <td className="px-5 py-3">
                        <p className="font-medium text-primary dark:text-gray-100">{f.name}</p>
                        <p className="text-[11px] font-mono text-muted">{f.code}</p>
                      </td>
                      {plans.map((p) => {
                        const checked = matrix[p.id]?.has(f.code) ?? false;
                        return (
                          <td key={p.id} className="px-5 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => toggleCell(p.id, f.code)}
                              aria-label={`Toggle ${f.code} for ${p.code}`}
                              className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-colors ${
                                checked
                                  ? 'bg-brand-500 border-brand-500 text-white'
                                  : 'border-border dark:border-gray-700 text-transparent hover:border-brand-400'
                              }`}
                            >
                              <Check size={15} />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
