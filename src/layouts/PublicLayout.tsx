import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useTheme } from '@/context/ThemeContext';

interface PublicLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  wide?: boolean;
}

export function PublicLayout({ children, title, subtitle, wide = false }: PublicLayoutProps) {
  const { theme, toggle } = useTheme();

  return (
    <div className="min-h-screen bg-canvas dark:bg-gray-950 text-primary dark:text-gray-100 flex flex-col">
      <header className="h-16 border-b border-border dark:border-gray-800 bg-card/80 dark:bg-gray-900/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/login" className="focus:outline-none">
            <Logo />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="text-xs sm:text-sm font-medium text-muted hover:text-primary dark:hover:text-gray-100 px-2.5 py-1.5 rounded-lg"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="text-xs sm:text-sm font-medium bg-brand-500 text-white hover:bg-brand-600 px-3.5 py-2 rounded-lg transition-colors"
            >
              Start free trial
            </Link>
            <button
              type="button"
              onClick={toggle}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-muted hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} space-y-6`}>
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-primary dark:text-gray-100">{title}</h1>
            {subtitle && <p className="text-sm text-muted dark:text-gray-400">{subtitle}</p>}
          </div>

          <div className="bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-2xl shadow-card p-6 sm:p-8">
            {children}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted dark:text-gray-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-brand-500" /> Tenant-isolated RBAC
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={14} className="text-accent-500" /> 14-day trial included
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
