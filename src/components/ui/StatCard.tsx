import type { ReactNode } from 'react';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: string;
  delta?: { value: string; positive?: boolean };
  icon: ReactNode;
  accent?: 'brand' | 'accent' | 'success' | 'warning';
  footnote?: string;
}

const accentMap = {
  brand: 'bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200',
  accent: 'bg-accent-50 text-accent-600 dark:bg-accent-900/40 dark:text-accent-200',
  success: 'bg-success-50 text-success-600 dark:bg-success-700/30 dark:text-success-100',
  warning: 'bg-warning-50 text-warning-600 dark:bg-warning-700/30 dark:text-warning-100',
};

export function StatCard({ label, value, delta, icon, accent = 'brand', footnote }: StatCardProps) {
  return (
    <Card padded className="hover:shadow-pop transition-shadow duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted dark:text-gray-400 uppercase tracking-wide">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-primary dark:text-gray-100 tnum">{value}</p>
          {footnote && <p className="mt-1 text-xs text-muted dark:text-gray-500">{footnote}</p>}
        </div>
        <div className={`h-10 w-10 shrink-0 rounded-lg flex items-center justify-center ${accentMap[accent]}`}>
          {icon}
        </div>
      </div>
      {delta && (
        <div className="mt-3 flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
              delta.positive ? 'text-success-600 dark:text-success-100' : 'text-error-600 dark:text-error-100'
            }`}
          >
            {delta.positive ? '▲' : '▼'} {delta.value}
          </span>
          <span className="text-xs text-muted dark:text-gray-500">vs last month</span>
        </div>
      )}
    </Card>
  );
}
