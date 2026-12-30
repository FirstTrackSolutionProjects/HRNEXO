import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Building2, Check, Globe, Lock, Mail, User } from 'lucide-react';
import { Button, FormInput, StatusBadge } from '@/components/ui';
import { PLAN_OPTIONS, ROLE_HOME } from '@/constants/features';
import { useAuth } from '@/context/AuthContext';
import { PublicLayout } from '@/layouts/PublicLayout';
import { ApiError } from '@/lib/api';
import type { PlanCode } from '@/types';

const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

function slugifySubdomain(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function RegisterPage() {
  const { registerTenant } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [companyName, setCompanyName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [subdomainTouched, setSubdomainTouched] = useState(false);
  const [planCode, setPlanCode] = useState<PlanCode>('PRO');

  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordChecks = useMemo(
    () => [
      { label: 'At least 10 characters', ok: password.length >= 10 },
      { label: 'One lowercase letter', ok: /[a-z]/.test(password) },
      { label: 'One uppercase letter', ok: /[A-Z]/.test(password) },
      { label: 'One digit', ok: /\d/.test(password) },
    ],
    [password],
  );

  const passwordValid = passwordChecks.every((c) => c.ok);
  const subdomainValid = SUBDOMAIN_RE.test(subdomain.trim().toLowerCase());

  const handleCompanyChange = (val: string) => {
    setCompanyName(val);
    if (!subdomainTouched) {
      setSubdomain(slugifySubdomain(val));
    }
  };

  const goNext = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (companyName.trim().length < 2) {
      setError('Company name must be at least 2 characters.');
      return;
    }
    if (!subdomainValid) {
      setError('Subdomain must be 3–63 lowercase letters, digits, or hyphens.');
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!passwordValid) {
      setError('Please meet all password requirements before continuing.');
      return;
    }
    setIsSubmitting(true);
    try {
      const user = await registerTenant({
        company_name: companyName.trim(),
        subdomain: subdomain.trim().toLowerCase(),
        admin_name: adminName.trim(),
        admin_email: adminEmail.trim().toLowerCase(),
        password,
        plan_code: planCode,
      });
      navigate(ROLE_HOME[user.role], { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create workspace.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLayout
      wide
      title="Launch your company workspace"
      subtitle="Creates your tenant, 14-day trial subscription, default attendance policy, and CL/SL/PL/LOP leave types."
    >
      {/* Step indicator */}
      <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-border dark:border-gray-800">
        <div className="flex items-center gap-2">
          <span
            className={`h-6 w-6 rounded-full text-xs font-semibold flex items-center justify-center ${
              step === 1 ? 'bg-brand-500 text-white' : 'bg-success text-white'
            }`}
          >
            {step > 1 ? <Check size={13} /> : '1'}
          </span>
          <span className={`text-xs font-medium ${step === 1 ? 'text-primary dark:text-gray-100' : 'text-muted'}`}>
            Company & Plan
          </span>
        </div>
        <div className="h-px flex-1 bg-border dark:bg-gray-800" />
        <div className="flex items-center gap-2">
          <span
            className={`h-6 w-6 rounded-full text-xs font-semibold flex items-center justify-center ${
              step === 2 ? 'bg-brand-500 text-white' : 'bg-gray-100 dark:bg-gray-800 text-muted'
            }`}
          >
            2
          </span>
          <span className={`text-xs font-medium ${step === 2 ? 'text-primary dark:text-gray-100' : 'text-muted'}`}>
            Admin Account
          </span>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-3.5 py-3 flex items-start gap-2.5 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {step === 1 ? (
        <form onSubmit={goNext} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Company name"
              required
              leftIcon={<Building2 size={16} />}
              placeholder="Acme Technologies Pvt Ltd"
              value={companyName}
              onChange={(e) => handleCompanyChange(e.target.value)}
            />
            <FormInput
              label="Workspace subdomain"
              required
              leftIcon={<Globe size={16} />}
              placeholder="acme-tech"
              value={subdomain}
              onChange={(e) => {
                setSubdomainTouched(true);
                setSubdomain(e.target.value.toLowerCase());
              }}
              hint={subdomain ? `${subdomain}.hrnexo.app` : '3–63 lowercase chars, digits, hyphens'}
              error={subdomain && !subdomainValid ? 'Invalid subdomain format' : undefined}
              className="font-mono"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-primary dark:text-gray-200 mb-2">Select trial plan</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PLAN_OPTIONS.map((p) => {
                const selected = planCode === p.code;
                return (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => setPlanCode(p.code)}
                    className={`text-left rounded-xl border p-3.5 transition-all ${
                      selected
                        ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-900/30 ring-1 ring-brand-500'
                        : 'border-border dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-primary dark:text-gray-100">{p.name}</span>
                      {p.code === 'PRO' && <StatusBadge tone="accent">Popular</StatusBadge>}
                    </div>
                    <p className="text-[11px] text-muted mt-1">{p.tagline}</p>
                    <ul className="mt-2.5 space-y-1">
                      {p.highlights.map((h) => (
                        <li key={h} className="text-[11px] text-muted dark:text-gray-400 flex items-start gap-1.5">
                          <Check size={12} className="text-brand-500 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>

          <Button type="submit" variant="secondary" size="lg" className="w-full" rightIcon={<ArrowRight size={16} />}>
            Continue to admin setup
          </Button>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="Admin full name"
            required
            leftIcon={<User size={16} />}
            placeholder="Priya Menon"
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
          />
          <FormInput
            label="Admin work email"
            type="email"
            required
            leftIcon={<Mail size={16} />}
            placeholder="priya@company.com"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
          />
          <FormInput
            label="Password"
            type="password"
            required
            leftIcon={<Lock size={16} />}
            placeholder="Create a strong password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/40 p-3">
            {passwordChecks.map((c) => (
              <div key={c.label} className="flex items-center gap-1.5 text-[11px]">
                <Check size={12} className={c.ok ? 'text-success' : 'text-muted/40'} />
                <span className={c.ok ? 'text-primary dark:text-gray-200' : 'text-muted'}>{c.label}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)} leftIcon={<ArrowLeft size={16} />}>
              Back
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="flex-1"
              isLoading={isSubmitting}
              loadingText="Creating workspace…"
            >
              Launch workspace
            </Button>
          </div>
        </form>
      )}

      <p className="mt-6 pt-5 border-t border-border dark:border-gray-800 text-center text-xs text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-600 dark:text-brand-200 hover:underline">
          Sign in
        </Link>
      </p>
    </PublicLayout>
  );
}
