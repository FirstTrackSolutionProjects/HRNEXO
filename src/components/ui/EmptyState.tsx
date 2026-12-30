import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center px-6 py-12 ${className}`}>
      <div className="h-12 w-12 rounded-xl bg-gray-100 dark:bg-gray-800 text-muted flex items-center justify-center">
        {icon ?? <Inbox size={22} />}
      </div>
      <h4 className="mt-3.5 text-sm font-semibold text-primary dark:text-gray-100">{title}</h4>
      {description && <p className="mt-1 max-w-sm text-xs text-muted dark:text-gray-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
