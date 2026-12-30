import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Lock, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getFlatNavItems } from '@/config/navigation';
import { useAuth } from '@/context/AuthContext';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const { role, partnerType, isManager, hasFeature } = useAuth();
  const navigate = useNavigate();

  const items = useMemo(() => {
    if (!role) return [];
    return getFlatNavItems({ role, partnerType, isManager });
  }, [role, partnerType, isManager]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((n) => n.label.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const go = (to: string, locked: boolean) => {
    if (locked) return;
    navigate(to);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4">
      <div className="absolute inset-0 bg-black/40 animate-fadeIn" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-700 rounded-xl shadow-pop overflow-hidden animate-scaleIn">
        <div className="flex items-center gap-3 px-4 h-14 border-b border-border dark:border-gray-800">
          <Search size={18} className="text-muted shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module or page…"
            className="flex-1 bg-transparent outline-none text-sm text-primary dark:text-gray-100 placeholder:text-muted"
          />
          <button type="button" onClick={onClose} className="text-muted hover:text-primary dark:hover:text-gray-100">
            <X size={16} />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">No results for "{query}"</p>
          ) : (
            filtered.map((n) => {
              const Icon = n.icon;
              const locked = Boolean(n.featureCode && !hasFeature(n.featureCode));
              return (
                <button
                  key={n.id}
                  type="button"
                  disabled={locked}
                  onClick={() => go(n.to, locked)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors group ${
                    locked ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <span className="h-8 w-8 rounded-md bg-gray-100 text-muted dark:bg-gray-800 dark:text-gray-400 flex items-center justify-center shrink-0 group-hover:bg-brand-50 group-hover:text-brand-600 dark:group-hover:bg-brand-900/40 dark:group-hover:text-brand-200">
                    <Icon size={16} />
                  </span>
                  <span className="flex-1 text-sm font-medium text-primary dark:text-gray-100">{n.label}</span>
                  {locked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                      <Lock size={12} /> Plan
                    </span>
                  ) : (
                    <ArrowRight size={15} className="text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                  )}
                </button>
              );
            })
          )}
        </div>
        <div className="px-4 h-9 border-t border-border dark:border-gray-800 flex items-center justify-between text-[11px] text-muted">
          <span>HRNEXO Quick Nav</span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded border border-border dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono">esc</kbd>
            to close
          </span>
        </div>
      </div>
    </div>
  );
}
