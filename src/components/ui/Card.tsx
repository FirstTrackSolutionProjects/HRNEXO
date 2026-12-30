import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  padded?: boolean;
}

export function Card({ children, className = '', title, subtitle, action, padded = true }: CardProps) {
  return (
    <section
      className={`min-w-0 bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-card ${className}`}
    >
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border dark:border-gray-800">
          <div className="min-w-0">
            {title && (
              <h3 className="text-sm font-semibold text-primary dark:text-gray-100 truncate">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs text-muted dark:text-gray-400 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0 max-w-full">{action}</div>}
        </header>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  );
}
