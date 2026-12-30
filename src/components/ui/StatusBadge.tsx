import type { ReactNode } from 'react';

type Tone = 'brand' | 'accent' | 'success' | 'warning' | 'error' | 'neutral' | 'info';

const tones: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-700 border-brand-100 dark:bg-brand-900/40 dark:text-brand-200 dark:border-brand-800',
  accent: 'bg-accent-50 text-accent-700 border-accent-100 dark:bg-accent-900/40 dark:text-accent-200 dark:border-accent-800',
  success: 'bg-success-50 text-success-700 border-success-100 dark:bg-success-700/25 dark:text-success-100 dark:border-success-700',
  warning: 'bg-warning-50 text-warning-700 border-warning-100 dark:bg-warning-700/25 dark:text-warning-100 dark:border-warning-700',
  error: 'bg-error-50 text-error-700 border-error-100 dark:bg-error-700/25 dark:text-error-100 dark:border-error-700',
  neutral: 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700',
  info: 'bg-sky-50 text-sky-700 border-sky-100 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-800',
};

interface StatusBadgeProps {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}

export function StatusBadge({ tone = 'neutral', children, dot, className = '' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulseDot" />}
      {children}
    </span>
  );
}
