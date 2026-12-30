import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, KeyRound, Lock } from 'lucide-react';
import { Button, FormInput } from '@/components/ui';
import { ROLE_HOME } from '@/constants/features';
import { useAuth } from '@/context/AuthContext';
import { PublicLayout } from '@/layouts/PublicLayout';
import { ApiError } from '@/lib/api';

export function AcceptInvitePage() {
  const { acceptInvite } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checks = useMemo(
    () => [
      { label: '10+ characters', ok: password.length >= 10 },
      { label: 'Lowercase letter', ok: /[a-z]/.test(password) },
      { label: 'Uppercase letter', ok: /[A-Z]/.test(password) },
      { label: 'Digit', ok: /\d/.test(password) },
    ],
    [password],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (token.trim().length < 10) {
      setError('Please enter a valid invitation token.');
      return;
    }
    if (!checks.every((c) => c.ok)) {
      setError('Password must meet all security requirements.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await acceptInvite(token.trim(), password);
      navigate(ROLE_HOME[user.role], { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to accept invitation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLayout
      title="Accept your invitation"
      subtitle="Set a password to activate your HRNEXO HR, Employee, or Partner account."
    >
      {error && (
        <div className="mb-4 rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-3.5 py-3 flex items-start gap-2.5 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormInput
          label="Invitation token"
          required
          leftIcon={<KeyRound size={16} />}
          placeholder="Paste invitation token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="font-mono text-xs"
        />
        <FormInput
          label="Create password"
          type="password"
          required
          leftIcon={<Lock size={16} />}
          placeholder="Min 10 chars, upper, lower & digit"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FormInput
          label="Confirm password"
          type="password"
          required
          leftIcon={<Lock size={16} />}
          placeholder="Re-enter password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={confirm && confirm !== password ? 'Passwords do not match' : undefined}
        />

        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/40 p-3">
          {checks.map((c) => (
            <div key={c.label} className="flex items-center gap-1.5 text-[11px]">
              <Check size={12} className={c.ok ? 'text-success' : 'text-muted/40'} />
              <span className={c.ok ? 'text-primary dark:text-gray-200' : 'text-muted'}>{c.label}</span>
            </div>
          ))}
        </div>

        <Button type="submit" variant="secondary" size="lg" className="w-full" isLoading={isSubmitting} loadingText="Activating account…">
          Activate & sign in
        </Button>
      </form>

      <p className="mt-6 pt-5 border-t border-border dark:border-gray-800 text-center text-xs text-muted">
        Already activated?{' '}
        <Link to="/login" className="font-medium text-brand-600 dark:text-brand-200 hover:underline">
          Sign in
        </Link>
      </p>
    </PublicLayout>
  );
}
