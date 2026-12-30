import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  MailPlus,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmModal,
  DataTable,
  EmptyState,
  FormInput,
  StatCard,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { ApiError, companyApi } from '@/lib/api';
import type { HrInvitationRow, HrUserRow, TenantSubscriptionDetail } from '@/types';
import { formatDate, formatDateTime, formatRelativeTime } from '@/utils/format';

function generateStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(symbols),
    pick(upper + lower + digits),
    pick(upper + lower + digits),
    pick(upper + lower + digits),
    pick(upper + lower + digits),
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function AdminTeamPage() {
  const [hrUsers, setHrUsers] = useState<HrUserRow[]>([]);
  const [invitations, setInvitations] = useState<HrInvitationRow[]>([]);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [sub, setSub] = useState<TenantSubscriptionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [mode, setMode] = useState<'DIRECT' | 'INVITE'>('DIRECT');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [mustChange, setMustChange] = useState(false);
  const [inviting, setInviting] = useState(false);

  const [createdCreds, setCreatedCreds] = useState<{ fullName: string; email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [resetTarget, setResetTarget] = useState<HrUserRow | null>(null);
  const [resetPass, setResetPass] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [resetMustChange, setResetMustChange] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [toggleTarget, setToggleTarget] = useState<HrUserRow | null>(null);
  const [toggling, setToggling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [users, subscription, invs] = await Promise.all([
        companyApi.hrUsers(),
        companyApi.subscription(),
        companyApi.hrInvitations().catch(() => [] as HrInvitationRow[]),
      ]);
      setHrUsers(users);
      setSub(subscription);
      setInvitations(invs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load HR accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setError(null);
    setSuccessMsg(null);
    setCreatedCreds(null);
    setCopied(false);
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    try {
      const res = await companyApi.inviteHrUser({
        full_name: cleanName,
        email: cleanEmail,
        personal_email: personalEmail.trim().toLowerCase() || undefined,
        ...(mode === 'DIRECT'
          ? { password, must_change_password: mustChange }
          : {}),
      });
      if (mode === 'DIRECT') {
        setCreatedCreds({ fullName: cleanName, email: cleanEmail, password });
        setSuccessMsg(`HR account created for ${cleanEmail} and account-setup notification queued to ${res.delivery_email ?? cleanEmail}.`);
      } else {
        setSuccessMsg(`Invitation #${res.invitation_id} queued to ${res.delivery_email ?? res.email} (status: ${res.email_status ?? 'QUEUED'}).`);
      }
      setFullName('');
      setEmail('');
      setPersonalEmail('');
      setPassword('');
      setMustChange(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create HR user.');
    } finally {
      setInviting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setError(null);
    setSuccessMsg(null);
    setCopied(false);
    try {
      await companyApi.resetHrPassword(resetTarget.id, {
        password: resetPass,
        must_change_password: resetMustChange,
      });
      setCreatedCreds({
        fullName: resetTarget.full_name,
        email: resetTarget.email,
        password: resetPass,
      });
      setSuccessMsg(`Password updated for ${resetTarget.email}.`);
      setResetTarget(null);
      setResetPass('');
      setResetMustChange(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reset HR password.');
    } finally {
      setResetting(false);
    }
  };

  const copyCreds = async () => {
    if (!createdCreds) return;
    const text = `HRNEXO HR Login\nURL: ${window.location.origin}/login\nID (Email): ${createdCreds.email}\nPassword: ${createdCreds.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    setError(null);
    try {
      await companyApi.setHrUserActive(toggleTarget.id, !toggleTarget.is_active);
      setToggleTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update HR user status.');
    } finally {
      setToggling(false);
    }
  };

  const handleResendHrInvite = async (inv: HrInvitationRow) => {
    setResendingId(inv.id);
    setError(null);
    setSuccessMsg(null);
    try {
      const out = await companyApi.resendHrInvitation(inv.id);
      setSuccessMsg(`Fresh invitation sent to ${out.delivery_email}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to resend invitation.');
    } finally {
      setResendingId(null);
    }
  };

  const columns: Column<HrUserRow>[] = [
    {
      key: 'full_name',
      header: 'HR User',
      sortable: true,
      render: (u) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{u.full_name}</p>
          <p className="text-xs font-mono text-muted">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (u) => (
        <StatusBadge tone={u.is_active ? 'success' : 'error'} dot>
          {u.is_active ? 'Active' : 'Deactivated'}
        </StatusBadge>
      ),
    },
    {
      key: 'last_login_at',
      header: 'Last Login',
      render: (u) => (
        <span className="text-xs font-mono text-muted">
          {u.last_login_at ? formatRelativeTime(u.last_login_at) : 'Never'}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Added',
      render: (u) => <span className="text-xs font-mono text-muted">{formatDate(u.created_at)}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (u) => (
        <div className="flex justify-end gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<KeyRound size={13} />}
            onClick={() => {
              setResetPass('');
              setResetMustChange(false);
              setShowResetPass(false);
              setResetTarget(u);
            }}
          >
            Set Password
          </Button>
          <Button
            size="sm"
            variant={u.is_active ? 'outline' : 'secondary'}
            leftIcon={u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
            onClick={() => setToggleTarget(u)}
          >
            {u.is_active ? 'Deactivate' : 'Reactivate'}
          </Button>
        </div>
      ),
    },
  ];

  const activeCount = hrUsers.filter((u) => u.is_active).length;
  const maxHr = sub?.plan?.max_hr_users;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">HR Team & Credentials</h1>
        <p className="text-sm text-muted mt-0.5">
          Create HR manager logins directly with email and password, or send email invitations within your plan quota.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:border-success-700/60 dark:bg-success-700/20 px-4 py-3 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} /> <span>{successMsg}</span>
        </div>
      )}

      {createdCreds && (
        <div className="rounded-xl border border-brand-200 bg-brand-50/70 dark:border-brand-800 dark:bg-brand-900/20 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-brand-800 dark:text-brand-200">
                HR Credentials Ready for {createdCreds.fullName}
              </p>
              <p className="text-[11px] text-muted">
                Give this login ID & password to your HR so they can sign in at <span className="font-mono">{window.location.origin}/login</span>.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={copyCreds} leftIcon={copied ? <Check size={13} /> : <Copy size={13} />}>
              {copied ? 'Copied' : 'Copy ID & Password'}
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs font-mono">
            <div className="rounded-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 px-3 py-2">
              <span className="text-muted font-sans block text-[11px]">Login ID (Email)</span>
              {createdCreds.email}
            </div>
            <div className="rounded-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 px-3 py-2">
              <span className="text-muted font-sans block text-[11px]">Password</span>
              {createdCreds.password}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-6">
        <div className="space-y-4">
          <StatCard
            label="HR Seat Usage"
            value={maxHr != null ? `${activeCount} / ${maxHr}` : String(activeCount)}
            icon={<Users size={18} />}
            accent="brand"
            footnote={`Plan: ${sub?.plan?.name ?? 'Current'}`}
          />

          <Card
            title="Add HR Manager"
            subtitle={mode === 'DIRECT' ? 'Set ID & password directly so HR can log in immediately' : 'Send an account activation link by email'}
          >
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-gray-100 dark:bg-gray-800 mb-4 text-xs">
              <button
                type="button"
                onClick={() => setMode('DIRECT')}
                className={`h-8 rounded-md font-medium transition-colors ${
                  mode === 'DIRECT'
                    ? 'bg-card dark:bg-gray-900 text-primary dark:text-gray-100 shadow-card'
                    : 'text-muted hover:text-primary'
                }`}
              >
                Set Credentials
              </button>
              <button
                type="button"
                onClick={() => setMode('INVITE')}
                className={`h-8 rounded-md font-medium transition-colors ${
                  mode === 'INVITE'
                    ? 'bg-card dark:bg-gray-900 text-primary dark:text-gray-100 shadow-card'
                    : 'text-muted hover:text-primary'
                }`}
              >
                Email Invite
              </button>
            </div>

            <form onSubmit={handleInvite} className="space-y-4">
              <FormInput
                label="Full name"
                required
                placeholder="Neha Iyer"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <FormInput
                label="Work email (Login ID)"
                type="email"
                required
                placeholder="neha@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <FormInput
                label="Personal / Delivery Email (optional)"
                type="email"
                placeholder="Defaults to work email above"
                value={personalEmail}
                onChange={(e) => setPersonalEmail(e.target.value)}
              />
              {mode === 'DIRECT' && (
                <>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-primary dark:text-gray-200">
                        Password <span className="text-error">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setPassword(generateStrongPassword());
                          setShowPass(true);
                        }}
                        className="text-[11px] font-medium text-brand-600 dark:text-brand-200 hover:underline inline-flex items-center gap-1"
                      >
                        <RefreshCw size={11} /> Generate Strong
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={10}
                        placeholder="Min 10 chars, upper, lower, digit"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full h-10 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 px-3 pr-10 text-sm font-mono text-primary dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((s) => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                      >
                        {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    <p className="text-[11px] text-muted">At least 10 characters with uppercase, lowercase, and a number.</p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
                    <input type="checkbox" checked={mustChange} onChange={(e) => setMustChange(e.target.checked)} />
                    <span>Require HR to change password later</span>
                  </label>
                </>
              )}
              <Button
                type="submit"
                variant="secondary"
                className="w-full"
                isLoading={inviting}
                leftIcon={mode === 'DIRECT' ? <UserPlus size={15} /> : <MailPlus size={15} />}
              >
                {mode === 'DIRECT' ? 'Create HR Account' : 'Send HR Invitation'}
              </Button>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card padded={false} title="HR Accounts" subtitle={`${hrUsers.length} total accounts`}>
            <DataTable
              columns={columns}
              rows={hrUsers}
              rowKey={(u) => String(u.id)}
              loading={loading}
              emptyState={
                <EmptyState title="No HR users yet" description="Create your first HR manager using the form on the left." />
              }
            />
          </Card>

          {invitations.length > 0 && (
            <Card padded={false} title="HR Invitations & Email Tracking" subtitle="Track invite acceptance and SMTP/log delivery">
              <div className="divide-y divide-border dark:divide-gray-800 text-xs">
                {invitations.map((inv) => (
                  <div key={inv.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-primary dark:text-gray-100">
                        {inv.full_name} <span className="font-mono text-muted">({inv.email})</span>
                      </p>
                      <p className="text-muted font-mono text-[11px]">
                        Delivered to: {inv.delivery_email} · Sent: {inv.last_sent_at ? formatDateTime(inv.last_sent_at) : formatDateTime(inv.created_at)} · Resends: {inv.resend_count}
                      </p>
                      {inv.last_error && <p className="text-error text-[11px] mt-0.5">{inv.last_error}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={inv.invite_status === 'ACCEPTED' ? 'success' : inv.invite_status === 'PENDING' ? 'info' : 'warning'}>
                        {inv.invite_status}
                      </StatusBadge>
                      {inv.email_status && (
                        <StatusBadge tone={inv.email_status === 'SENT' ? 'success' : inv.email_status === 'FAILED' ? 'error' : 'warning'}>
                          Mail: {inv.email_status}{inv.delivery_mode === 'DEV_LOG' ? ' (DEV_LOG)' : ''}
                        </StatusBadge>
                      )}
                      {inv.invite_status !== 'ACCEPTED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={resendingId === inv.id}
                          onClick={() => handleResendHrInvite(inv)}
                          leftIcon={<RefreshCw size={12} />}
                        >
                          Resend
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      {resetTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setResetTarget(null)} />
          <form onSubmit={handleResetPassword} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Set New HR Password</h3>
                <p className="text-xs text-muted">{resetTarget.full_name} ({resetTarget.email})</p>
              </div>
              <button type="button" onClick={() => setResetTarget(null)} className="text-muted"><X size={18} /></button>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-primary dark:text-gray-200">New Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setResetPass(generateStrongPassword());
                    setShowResetPass(true);
                  }}
                  className="text-[11px] font-medium text-brand-600 dark:text-brand-200 hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw size={11} /> Generate Strong
                </button>
              </div>
              <div className="relative">
                <input
                  type={showResetPass ? 'text' : 'password'}
                  required
                  minLength={10}
                  placeholder="Min 10 chars, upper, lower, digit"
                  value={resetPass}
                  onChange={(e) => setResetPass(e.target.value)}
                  className="w-full h-10 rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 px-3 pr-10 text-sm font-mono text-primary dark:text-gray-100"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPass((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
                >
                  {showResetPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <p className="text-[11px] text-muted">Active HR sessions will be signed out so they can log in with the new password.</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
              <input type="checkbox" checked={resetMustChange} onChange={(e) => setResetMustChange(e.target.checked)} />
              <span>Mark as temporary password</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setResetTarget(null)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={resetting}>Save Password</Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(toggleTarget)}
        title={toggleTarget?.is_active ? 'Deactivate HR account?' : 'Reactivate HR account?'}
        tone={toggleTarget?.is_active ? 'danger' : 'primary'}
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Reactivate'}
        isLoading={toggling}
        onConfirm={handleToggleActive}
        onCancel={() => setToggleTarget(null)}
        message={
          toggleTarget?.is_active
            ? `Deactivating ${toggleTarget.full_name} immediately revokes all active sessions.`
            : `Restore HR access for ${toggleTarget?.full_name}?`
        }
      />
    </div>
  );
}
