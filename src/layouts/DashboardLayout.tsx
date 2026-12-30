import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { CommandPalette } from '@/components/CommandPalette';
import { Button, FormInput } from '@/components/ui';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { filterNavItemsForUser, getFlatNavItems, NAV_SECTIONS } from '@/config/navigation';
import { FEATURE_LABELS } from '@/constants/features';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { ApiError, authApi, companyApi, superadminApi } from '@/lib/api';
import { essApi, essMeetingsApi, squadsApi } from '@/lib/employeePartnerApi';
import { hrAttendanceApi, hrEmployeesApi, hrLeavesApi, hrReimbursementsApi } from '@/lib/hrApi';
import type { FeatureCode } from '@/types';

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const {
    user,
    tenant,
    role,
    roleLabel,
    partnerType,
    isManager,
    initials,
    hasFeature,
    logout,
    paymentAlert,
    clearPaymentAlert,
  } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifs, setNotifs] = useState<Array<{ id: string; label: string; count: number; to: string }>>([]);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdErr, setPwdErr] = useState<string | null>(null);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [location.pathname, location.search]);

  const loadNotifications = useCallback(async () => {
    if (!role) return;
    setNotifLoading(true);
    const items: Array<{ id: string; label: string; count: number; to: string }> = [];
    try {
      if (role === 'SUPER_ADMIN') {
        const dash = await superadminApi.dashboard();
        const failed = Number(dash.email_queue?.failed ?? 0);
        const queued = Number(dash.email_queue?.queued ?? 0);
        if (failed > 0) items.push({ id: 'sa-fail', label: 'Failed outbound emails', count: failed, to: '/superadmin/logs' });
        if (queued > 0) items.push({ id: 'sa-queue', label: 'Queued outbound emails', count: queued, to: '/superadmin/logs' });
      } else if (role === 'COMPANY_ADMIN') {
        const dash = await companyApi.dashboard();
        if (dash.pending_approvals > 0) items.push({ id: 'ca-app', label: 'Pending approvals awaiting sign-off', count: dash.pending_approvals, to: '/admin' });
        if (dash.pending_leaves > 0) items.push({ id: 'ca-lv', label: 'Pending employee leave requests', count: dash.pending_leaves, to: '/hr/operations?tab=leaves' });
      } else if (role === 'HR') {
        const [lv, rg, rm, res] = await Promise.all([
          hasFeature('leave_management') ? hrLeavesApi.requests({ status: 'PENDING', limit: 1 }).then((r) => r.meta.total).catch(() => 0) : Promise.resolve(0),
          hasFeature('attendance') ? hrAttendanceApi.regularizations('PENDING').then((r) => r.length).catch(() => 0) : Promise.resolve(0),
          hasFeature('reimbursements') ? hrReimbursementsApi.list({ status: 'PENDING', limit: 1 }).then((r) => r.meta.total).catch(() => 0) : Promise.resolve(0),
          hrEmployeesApi.resignations('PENDING').then((r) => r.length).catch(() => 0),
        ]);
        if (lv > 0) items.push({ id: 'hr-lv', label: 'Pending leave requests', count: lv, to: '/hr/operations?tab=leaves' });
        if (rg > 0) items.push({ id: 'hr-rg', label: 'Pending attendance regularizations', count: rg, to: '/hr/operations?tab=attendance' });
        if (rm > 0) items.push({ id: 'hr-rm', label: 'Pending reimbursement claims', count: rm, to: '/hr/operations?tab=reimbursements' });
        if (res > 0) items.push({ id: 'hr-res', label: 'Pending resignation requests', count: res, to: '/hr/employees' });
      } else if (role === 'EMPLOYEE') {
        const [tasks, mtgs, teamLv] = await Promise.all([
          hasFeature('task_kanban') ? squadsApi.myTasks().then((r) => r.length).catch(() => 0) : Promise.resolve(0),
          hasFeature('meeting_scheduler') ? essMeetingsApi.mine().then((r) => r.filter((m) => m.status === 'SCHEDULED' && m.my_rsvp === 'PENDING').length).catch(() => 0) : Promise.resolve(0),
          isManager ? essApi.teamLeaveRequests('PENDING').then((r) => r.meta.total).catch(() => 0) : Promise.resolve(0),
        ]);
        if (tasks > 0) items.push({ id: 'emp-tsk', label: 'Open squad tasks assigned to you', count: tasks, to: '/employee/squads' });
        if (mtgs > 0) items.push({ id: 'emp-mtg', label: 'Meeting invites awaiting RSVP', count: mtgs, to: '/employee/meetings' });
        if (teamLv > 0) items.push({ id: 'emp-tlv', label: 'Team leave requests to review', count: teamLv, to: '/employee/team' });
      }
      setNotifs(items);
    } finally {
      setNotifLoading(false);
    }
  }, [role, hasFeature, isManager]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdErr(null);
    setPwdMsg(null);
    if (newPwd !== confirmPwd) {
      setPwdErr('New passwords do not match.');
      return;
    }
    setPwdBusy(true);
    try {
      const res = await authApi.changePassword(curPwd, newPwd);
      setPwdMsg(res.message || 'Password updated. All other sessions were signed out.');
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      setPwdErr(err instanceof ApiError ? err.message : 'Unable to change password.');
    } finally {
      setPwdBusy(false);
    }
  };

  const sections = useMemo(() => {
    if (!role) return [];
    return NAV_SECTIONS.filter((s) => s.roles.includes(role))
      .map((s) => ({
        ...s,
        items: filterNavItemsForUser(s.items, { role, partnerType, isManager }),
      }))
      .filter((s) => s.items.length > 0);
  }, [role, partnerType, isManager]);

  const flatItems = useMemo(() => {
    if (!role) return [];
    return getFlatNavItems({ role, partnerType, isManager });
  }, [role, partnerType, isManager]);

  const currentFullPath = `${location.pathname}${location.search}`;
  const isItemActive = (to: string) => {
    if (to.includes('?')) return currentFullPath === to;
    return location.pathname === to && !location.search;
  };

  const activeItem = flatItems.find((n) => isItemActive(n.to)) ?? flatItems[0];
  const crumb = activeItem?.label ?? 'Dashboard';

  const toggleSection = (id: string) => {
    setCollapsedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleLockedClick = (code: FeatureCode, label: string) => {
    const featName = FEATURE_LABELS[code] ?? label;
    setLockedNotice(`${featName} requires a higher plan (${tenant?.plan_code ?? 'current'} plan does not include it).`);
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNavSections = (compact: boolean) => (
    <div className="space-y-4">
      {sections.map((section) => {
        const isClosed = Boolean(collapsedSections[section.id]);
        return (
          <div key={section.id}>
            {!compact && (
              <button
                type="button"
                onClick={() => toggleSection(section.id)}
                className="w-full flex items-center justify-between px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted hover:text-primary dark:hover:text-gray-200"
              >
                <span>{section.title}</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform ${isClosed ? '-rotate-90' : ''}`}
                />
              </button>
            )}
            {(!isClosed || compact) && (
              <ul className="space-y-0.5">
                {section.items.map((n) => {
                  const Icon = n.icon;
                  const active = isItemActive(n.to);
                  const locked = Boolean(n.featureCode && !hasFeature(n.featureCode));

                  if (locked && n.featureCode) {
                    const code = n.featureCode;
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => handleLockedClick(code, n.label)}
                          title={`${n.label} — upgrade plan to unlock`}
                          className={`w-full flex items-center gap-3 px-3 h-10 rounded-lg text-sm font-medium text-muted/70 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors ${
                            compact ? 'justify-center px-0' : ''
                          }`}
                        >
                          <Icon size={18} className="shrink-0 opacity-60" />
                          {!compact && (
                            <>
                              <span className="flex-1 truncate text-left">{n.label}</span>
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[10px] font-medium text-muted">
                                <Lock size={10} /> Plan
                              </span>
                            </>
                          )}
                        </button>
                      </li>
                    );
                  }

                  return (
                    <li key={n.id}>
                      <NavLink
                        to={n.to}
                        title={compact ? n.label : undefined}
                        className={`flex items-center gap-3 px-3 h-10 rounded-lg text-sm font-medium transition-all relative ${
                          compact ? 'justify-center px-0' : ''
                        } ${
                          active
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-100'
                            : 'text-muted hover:bg-gray-50 hover:text-primary dark:hover:bg-gray-800 dark:hover:text-gray-100'
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-brand-500" />
                        )}
                        <Icon size={18} className={`shrink-0 ${active ? 'text-brand-600 dark:text-brand-200' : ''}`} />
                        {!compact && <span className="flex-1 truncate">{n.label}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas dark:bg-gray-950 text-primary dark:text-gray-100 lg:flex">
      {/* Permanent desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-sidebar lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-card dark:bg-gray-900 border-r border-border dark:border-gray-800 z-40">
        <div className="h-16 flex items-center px-4 border-b border-border dark:border-gray-800 shrink-0">
          <Logo />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">{renderNavSections(false)}</nav>

        <div className="p-3 border-t border-border dark:border-gray-800 space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPwdErr(null);
              setPwdMsg(null);
              setPwdOpen(true);
            }}
            title="Account & Change Password"
            className="w-full text-left flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-primary dark:text-gray-100 truncate">{user?.full_name}</p>
              <p className="text-xs text-muted truncate">{user?.email}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="w-full flex items-center gap-2.5 h-9 px-3 rounded-lg text-xs font-medium text-muted hover:text-error hover:bg-error-50 dark:hover:bg-error-700/20 dark:hover:text-error-100 transition-colors"
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40 animate-fadeIn" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-card dark:bg-gray-900 border-r border-border dark:border-gray-800 flex flex-col animate-slideIn">
            <div className="h-16 flex items-center justify-between px-5 border-b border-border dark:border-gray-800">
              <Logo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="h-11 w-11 rounded-lg flex items-center justify-center text-muted hover:bg-gray-100 dark:hover:bg-gray-800"
                aria-label="Close navigation"
              >
                <X size={20} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">{renderNavSections(false)}</nav>
            <div className="p-4 border-t border-border dark:border-gray-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{user?.full_name}</p>
                <p className="text-xs text-muted truncate">{roleLabel}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="h-11 px-3 rounded-lg border border-border dark:border-gray-700 text-xs font-medium text-error inline-flex items-center gap-1.5"
              >
                <LogOut size={15} /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-card/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-border dark:border-gray-800 flex items-center gap-3 px-4 sm:px-6 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden h-11 w-11 -ml-2 rounded-lg flex items-center justify-center text-muted hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>

          {/* Breadcrumb */}
          <div className="hidden sm:flex items-center gap-2 text-sm shrink-0">
            <span className="text-muted">{tenant?.name ?? 'HRNEXO Platform'}</span>
            <span className="text-muted/50">/</span>
            <span className="font-semibold text-primary dark:text-gray-100">{crumb}</span>
          </div>

          {/* Search trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="ml-auto sm:ml-4 flex-1 max-w-md flex items-center gap-2 h-9 px-3 rounded-lg border border-border dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 text-muted hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
          >
            <Search size={15} />
            <span className="text-sm">Search…</span>
            <kbd className="ml-auto hidden sm:flex items-center gap-0.5 text-[10px] font-mono text-muted border border-border dark:border-gray-700 rounded px-1.5 py-0.5 bg-card dark:bg-gray-900">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto sm:ml-2">
            {tenant?.plan_code && (
              <StatusBadge tone="brand" className="hidden md:inline-flex">
                {tenant.plan_code}
              </StatusBadge>
            )}
            <StatusBadge tone="neutral" className="hidden sm:inline-flex">
              {roleLabel}
              {role === 'PARTNER' && partnerType ? ` · ${partnerType === 'COMPLIANCE_CA' ? 'CA' : 'Hiring'}` : ''}
            </StatusBadge>
            <button
              type="button"
              onClick={toggle}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-muted hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) void loadNotifications();
                }}
                className="h-9 w-9 rounded-lg flex items-center justify-center text-muted hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors relative"
                aria-label="Notifications"
              >
                <Bell size={18} />
                {notifs.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent-500" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-border dark:border-gray-700 bg-card dark:bg-gray-900 shadow-pop z-50 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-border dark:border-gray-800 flex items-center justify-between">
                    <span className="text-xs font-semibold">Action Center</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-muted"><X size={14} /></button>
                  </div>
                  <div className="divide-y divide-border dark:divide-gray-800 max-h-72 overflow-y-auto">
                    {notifLoading ? (
                      <p className="p-4 text-xs text-muted text-center">Checking updates…</p>
                    ) : notifs.length === 0 ? (
                      <p className="p-4 text-xs text-muted text-center">All caught up — no pending items.</p>
                    ) : (
                      notifs.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.to);
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-primary dark:text-gray-200">{n.label}</span>
                          <StatusBadge tone="brand">{n.count}</StatusBadge>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="px-4 py-2 border-t border-border dark:border-gray-800 bg-gray-50/50 dark:bg-gray-950/30">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        setPwdOpen(true);
                      }}
                      className="text-[11px] font-medium text-brand-600 dark:text-brand-200 hover:underline inline-flex items-center gap-1"
                    >
                      <KeyRound size={12} /> Account & Change Password
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="w-full p-4 sm:p-6 pb-24 lg:pb-8 max-w-[1440px] mx-auto space-y-4">
          {(paymentAlert || lockedNotice) && (
            <div className="rounded-xl border border-warning-100 bg-warning-50 dark:border-warning-700/60 dark:bg-warning-700/20 px-4 py-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-warning-700 dark:text-warning-100">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">Plan or Subscription Restriction</p>
                  <p className="text-xs opacity-90 mt-0.5">
                    {paymentAlert?.message ?? lockedNotice}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearPaymentAlert();
                  setLockedNotice(null);
                }}
                className="text-warning-700 dark:text-warning-100 hover:opacity-75"
                aria-label="Dismiss alert"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Mobile bottom nav (44px+ touch targets) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 dark:bg-gray-900/95 backdrop-blur-md border-t border-border dark:border-gray-800 flex items-center justify-around h-16 px-2">
        {flatItems
          .filter((item) => !item.featureCode || hasFeature(item.featureCode))
          .slice(0, 4)
          .map((n) => {
            const Icon = n.icon;
            const active = isItemActive(n.to);
            return (
              <NavLink
                key={`bn-${n.id}`}
                to={n.to}
                className="min-h-[44px] min-w-[44px] px-2 flex-1 flex flex-col items-center justify-center gap-0.5 text-muted rounded-lg"
              >
                <Icon size={20} className={active ? 'text-brand-500' : ''} />
                <span className={`text-[10px] font-medium truncate max-w-[72px] ${active ? 'text-brand-600 dark:text-brand-200' : ''}`}>
                  {n.label}
                </span>
              </NavLink>
            );
          })}
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {pwdOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPwdOpen(false)} />
          <form onSubmit={handleChangePassword} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Account & Password</h3>
                <p className="text-xs text-muted">{user?.full_name} · {user?.email}</p>
              </div>
              <button type="button" onClick={() => setPwdOpen(false)} className="text-muted"><X size={18} /></button>
            </div>
            {pwdErr && (
              <div className="rounded-lg border border-error-100 bg-error-50 dark:bg-error-700/20 px-3 py-2 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
                <AlertCircle size={15} /> <span>{pwdErr}</span>
              </div>
            )}
            {pwdMsg && (
              <div className="rounded-lg border border-success-100 bg-success-50 dark:bg-success-700/20 px-3 py-2 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
                <CheckCircle2 size={15} /> <span>{pwdMsg}</span>
              </div>
            )}
            <FormInput label="Current Password" type="password" required value={curPwd} onChange={(e) => setCurPwd(e.target.value)} />
            <FormInput label="New Password" type="password" required value={newPwd} onChange={(e) => setNewPwd(e.target.value)} hint="Min 10 chars, upper, lower & digit" />
            <FormInput label="Confirm New Password" type="password" required value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPwdOpen(false)}>Close</Button>
              <Button type="submit" variant="secondary" isLoading={pwdBusy}>Update Password</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
