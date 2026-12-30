import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 480,
}: SlideOverDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30 animate-fadeIn" onClick={onClose} />
      <aside
        className="relative h-full max-w-full bg-card dark:bg-gray-900 border-l border-border dark:border-gray-800 shadow-drawer flex flex-col animate-slideIn"
        style={{ width }}
      >
        <header className="flex items-start justify-between gap-3 px-5 sm:px-6 py-5 border-b border-border dark:border-gray-800">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold text-primary dark:text-gray-100 truncate">{title}</h2>}
            {subtitle && <p className="text-sm text-muted dark:text-gray-400 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 h-9 w-9 rounded-lg flex items-center justify-center text-muted hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close drawer"
          >
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">{children}</div>
        {footer && (
          <footer className="px-5 sm:px-6 py-4 border-t border-border dark:border-gray-800 bg-gray-50/50 dark:bg-gray-950/40">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}
