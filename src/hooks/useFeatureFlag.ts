import { useAuth } from '@/context/AuthContext';
import type { FeatureCode } from '@/types';

export function useFeatureFlag(code?: FeatureCode) {
  const { hasFeature, tenant, subscription } = useAuth();
  return {
    enabled: code ? hasFeature(code) : true,
    planCode: tenant?.plan_code ?? null,
    subscriptionStatus: subscription?.status ?? null,
  };
}
