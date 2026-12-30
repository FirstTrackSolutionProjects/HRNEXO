import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, ChevronDown, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import { Button, FormInput } from '@/components/ui';
import { DEV_CREDENTIALS, ROLE_HOME } from '@/constants/features';
import { useAuth } from '@/context/AuthContext';
import { PublicLayout } from '@/layouts/PublicLayout';
import { ApiError, authApi } from '@/lib/api';

type AuthMode = 'login' | 'forgot' | 'reset';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialToken = searchParams.get('token') ?? '';
  const initialMode: AuthMode = location.pathname === '/reset-password' || initialToken ? 'reset' : 'login';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetToken, setResetToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [devOpen, setDevOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from && from !== '/login' ? from : ROLE_HOME[user.role], { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setSuccessMsg(res.message || 'If that email exists, a reset link has been sent.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send reset email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      const res = await authApi.resetPassword(resetToken.trim(), newPassword);
      setSuccessMsg(res.message || 'Password updated. Please sign in.');
      setMode('login');
      setPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDevCredentials = () => {
    setMode('login');
    setEmail(DEV_CREDENTIALS.email);
    setPassword(DEV_CREDENTIALS.password);
    setError(null);
  };

  const title =
    mode === 'login'
      ? 'Sign in to HRNEXO'
      : mode === 'forgot'
        ? 'Reset your password'
        : 'Set a new password';

  const subtitle =
    mode === 'login'
      ? 'Access your company workspace, payroll, and people operations.'
      : mode === 'forgot'
        ? 'Enter your account email and we will send a password reset token.'
        : 'Paste your reset token and choose a strong password.';

  return (
    <PublicLayout title={title} subtitle={subtitle}>
      {error && (
        <div className="mb-4 rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-3.5 py-3 flex items-start gap-2.5 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 rounded-xl border border-success-100 bg-success-50 dark:border-success-700/60 dark:bg-success-700/20 px-3.5 py-3 flex items-start gap-2.5 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {mode === 'login' && (
        <form onSubmit={handleLogin} className="space-y-4">
          <FormInput
            label="Work email"
            type="email"
            autoComplete="email"
            required
            leftIcon={<Mail size={16} />}
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <FormInput
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            leftIcon={<Lock size={16} />}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="text-muted hover:text-primary dark:hover:text-gray-100 p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            }
          />

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setError(null);
                setSuccessMsg(null);
              }}
              className="font-medium text-brand-600 dark:text-brand-200 hover:underline"
            >
              Forgot password?
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError(null);
                setSuccessMsg(null);
              }}
              className="text-muted hover:text-primary dark:hover:text-gray-200 hover:underline"
            >
              Have a reset token?
            </button>
          </div>

          <Button type="submit" variant="secondary" size="lg" className="w-full" isLoading={isSubmitting} loadingText="Signing in…">
            Sign in
          </Button>
        </form>
      )}

      {mode === 'forgot' && (
        <form onSubmit={handleForgot} className="space-y-4">
          <FormInput
            label="Account email"
            type="email"
            required
            leftIcon={<Mail size={16} />}
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Button type="submit" variant="secondary" size="lg" className="w-full" isLoading={isSubmitting} loadingText="Sending…">
            Send reset link
          </Button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className="inline-flex items-center gap-1 text-muted hover:text-primary dark:hover:text-gray-100"
            >
              <ArrowLeft size={13} /> Back to sign in
            </button>
            <button
              type="button"
              onClick={() => setMode('reset')}
              className="font-medium text-brand-600 dark:text-brand-200 hover:underline"
            >
              Enter reset token →
            </button>
          </div>
        </form>
      )}

      {mode === 'reset' && (
        <form onSubmit={handleReset} className="space-y-4">
          <FormInput
            label="Reset token"
            required
            leftIcon={<KeyRound size={16} />}
            placeholder="Paste token from reset email"
            value={resetToken}
            onChange={(e) => setResetToken(e.target.value)}
            className="font-mono text-xs"
          />

          <FormInput
            label="New password"
            type={showPassword ? 'text' : 'password'}
            required
            leftIcon={<Lock size={16} />}
            placeholder="Min 10 chars, upper, lower & digit"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            hint="At least 10 characters with uppercase, lowercase, and a number."
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="text-muted hover:text-primary dark:hover:text-gray-100 p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            }
          />

          <Button type="submit" variant="secondary" size="lg" className="w-full" isLoading={isSubmitting} loadingText="Updating…">
            Update password
          </Button>

          <button
            type="button"
            onClick={() => setMode('login')}
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-primary dark:hover:text-gray-100"
          >
            <ArrowLeft size={13} /> Back to sign in
          </button>
        </form>
      )}

      {/* Collapsible Quick Dev Credentials helper */}
      <div className="mt-6 pt-5 border-t border-border dark:border-gray-800 space-y-4">
        <div className="rounded-xl border border-border dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/50 overflow-hidden">
          <button
            type="button"
            onClick={() => setDevOpen((o) => !o)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-muted hover:text-primary dark:hover:text-gray-100"
          >
            <span>Quick Dev Credentials</span>
            <ChevronDown size={14} className={`transition-transform ${devOpen ? 'rotate-180' : ''}`} />
          </button>
          {devOpen && (
            <div className="px-3.5 pb-3.5 pt-1 border-t border-border/70 dark:border-gray-800 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-primary dark:text-gray-200">
                <span className="truncate">{DEV_CREDENTIALS.email}</span>
                <span className="text-muted">{DEV_CREDENTIALS.password}</span>
              </div>
              <Button type="button" variant="outline" size="sm" className="w-full" onClick={fillDevCredentials}>
                Fill dev credentials
              </Button>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-muted">
          Setting up a new company?{' '}
          <Link to="/register" className="font-medium text-brand-600 dark:text-brand-200 hover:underline">
            Create workspace (14-day trial)
          </Link>
        </p>
      </div>
    </PublicLayout>
  );
}
