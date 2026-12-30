import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PLAN_FEATURES, ROLE_LABELS } from '@/constants/features';
import {
  authApi,
  companyApi,
  employeesApi,
  onAuthExpired,
  onPaymentRequired,
  type PaymentGateEvent,
} from '@/lib/api';
import type {
  AuthUser,
  EmployeeProfileSummary,
  FeatureCode,
  PartnerType,
  RegisterTenantInput,
  Role,
  SubscriptionInfo,
  TeamMember,
  TenantInfo,
} from '@/types';
import { getInitials } from '@/utils/format';
import { tokenStorage } from '@/utils/storage';

interface AuthCtx {
  user: AuthUser | null;
  tenant: TenantInfo | null;
  employee: EmployeeProfileSummary | null;
  role: Role | null;
  roleLabel: string;
  partnerType: PartnerType | null;
  permissions: string[];
  directReports: TeamMember[];
  isManager: boolean;
  subscription: SubscriptionInfo | null;
  features: Record<string, boolean>;
  isAuthenticated: boolean;
  isLoading: boolean;
  paymentAlert: PaymentGateEvent | null;
  clearPaymentAlert: () => void;
  login: (email: string, password: string) => Promise<AuthUser>;
  registerTenant: (input: RegisterTenantInput) => Promise<AuthUser>;
  acceptInvite: (token: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasFeature: (code: FeatureCode) => boolean;
  hasPermission: (code: string) => boolean;
  initials: string;
}

const AuthContext = createContext<AuthCtx | undefined>(undefined);

function deriveDefaultFeatures(tenant: TenantInfo | null): Record<string, boolean> {
  if (!tenant?.plan_code) return {};
  const enabledCodes = new Set<string>(PLAN_FEATURES[tenant.plan_code] ?? []);
  const map: Record<string, boolean> = {};
  (Object.values(PLAN_FEATURES).flat() as string[]).forEach((code) => {
    map[code] = enabledCodes.has(code);
  });
  return map;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [employee, setEmployee] = useState<EmployeeProfileSummary | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [directReports, setDirectReports] = useState<TeamMember[]>([]);
  const [serverIsManager, setServerIsManager] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    return Boolean(tokenStorage.getAccessToken() || tokenStorage.getRefreshToken());
  });
  const [paymentAlert, setPaymentAlert] = useState<PaymentGateEvent | null>(null);

  const resetSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    setTenant(null);
    setEmployee(null);
    setPermissions([]);
    setDirectReports([]);
    setServerIsManager(false);
    setSubscription(null);
    setFeatures({});
    setPaymentAlert(null);
  }, []);

  const hydrateSession = useCallback(async () => {
    const hasTokens = Boolean(tokenStorage.getAccessToken() || tokenStorage.getRefreshToken());
    if (!hasTokens) {
      setIsLoading(false);
      return;
    }

    try {
      const me = await authApi.me();
      setUser(me.user);
      setTenant(me.tenant);
      setEmployee(me.employee);
      setPermissions(me.permissions ?? []);
      setServerIsManager(Boolean(me.is_manager));
      setFeatures(deriveDefaultFeatures(me.tenant));

      // Load manager direct reports when user has an employee profile
      if (me.user.employee_id) {
        employeesApi
          .team()
          .then((list) => setDirectReports(Array.isArray(list) ? list : []))
          .catch(() => setDirectReports([]));
      } else {
        setDirectReports([]);
      }

      // Company Admin can resolve exact tenant feature overrides + subscription status
      if (me.user.role === 'COMPANY_ADMIN') {
        companyApi
          .subscription()
          .then((sub) => {
            setSubscription(sub.subscription ?? null);
            if (Array.isArray(sub.features) && sub.features.length > 0) {
              const map: Record<string, boolean> = {};
              sub.features.forEach((f) => {
                map[f.code] = Boolean(Number(f.enabled));
              });
              setFeatures(map);
            }
          })
          .catch(() => {
            // Fall back to plan defaults derived from /auth/me
          });
      } else {
        setSubscription(null);
      }
    } catch {
      resetSession();
    } finally {
      setIsLoading(false);
    }
  }, [resetSession]);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    const unsubExpired = onAuthExpired(() => {
      resetSession();
      setIsLoading(false);
    });
    const unsubPayment = onPaymentRequired((evt) => {
      setPaymentAlert(evt);
    });
    return () => {
      unsubExpired();
      unsubPayment();
    };
  }, [resetSession]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const res = await authApi.login(email, password);
      tokenStorage.setTokens(res.access_token, res.refresh_token);
      setUser(res.user);
      setTenant(res.tenant);
      setFeatures(deriveDefaultFeatures(res.tenant));
      setIsLoading(true);
      await hydrateSession();
      return res.user;
    },
    [hydrateSession],
  );

  const registerTenant = useCallback(
    async (input: RegisterTenantInput): Promise<AuthUser> => {
      const res = await authApi.registerTenant(input);
      tokenStorage.setTokens(res.access_token, res.refresh_token);
      setUser(res.user);
      setTenant(res.tenant);
      setFeatures(deriveDefaultFeatures(res.tenant));
      setIsLoading(true);
      await hydrateSession();
      return res.user;
    },
    [hydrateSession],
  );

  const acceptInvite = useCallback(
    async (token: string, password: string): Promise<AuthUser> => {
      const res = await authApi.acceptInvite(token, password);
      tokenStorage.setTokens(res.access_token, res.refresh_token);
      setUser(res.user);
      setTenant(res.tenant);
      setFeatures(deriveDefaultFeatures(res.tenant));
      setIsLoading(true);
      await hydrateSession();
      return res.user;
    },
    [hydrateSession],
  );

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    resetSession();
    if (refreshToken) {
      await authApi.logout(refreshToken).catch(() => undefined);
    }
  }, [resetSession]);

  const hasFeature = useCallback(
    (code: FeatureCode): boolean => {
      if (!user) return false;
      if (user.role === 'SUPER_ADMIN') return true;
      if (code in features) return Boolean(features[code]);
      if (tenant?.plan_code) return PLAN_FEATURES[tenant.plan_code]?.includes(code) ?? false;
      return true;
    },
    [features, tenant?.plan_code, user],
  );

  const hasPermission = useCallback(
    (code: string): boolean => permissions.includes(code),
    [permissions],
  );

  const clearPaymentAlert = useCallback(() => setPaymentAlert(null), []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      tenant,
      employee,
      role: user?.role ?? null,
      roleLabel: user ? ROLE_LABELS[user.role] : '',
      partnerType: user?.partner_type ?? null,
      permissions,
      directReports,
      isManager: serverIsManager || directReports.length > 0,
      subscription,
      features,
      isAuthenticated: Boolean(user),
      isLoading,
      paymentAlert,
      clearPaymentAlert,
      login,
      registerTenant,
      acceptInvite,
      logout,
      refreshProfile: hydrateSession,
      hasFeature,
      hasPermission,
      initials: getInitials(user?.full_name),
    }),
    [
      user,
      tenant,
      employee,
      permissions,
      directReports,
      serverIsManager,
      subscription,
      features,
      isLoading,
      paymentAlert,
      clearPaymentAlert,
      login,
      registerTenant,
      acceptInvite,
      logout,
      hydrateSession,
      hasFeature,
      hasPermission,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
