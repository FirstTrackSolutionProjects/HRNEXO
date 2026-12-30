import { Building2 } from 'lucide-react';

export function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-9 w-9 shrink-0 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-sm shadow-brand-500/30">
        <Building2 size={18} className="text-white" />
      </div>
      {!collapsed && (
        <div className="leading-tight">
          <p className="text-[15px] font-bold text-primary dark:text-white tracking-tight">
            HR<span className="text-brand-500">NEXO</span>
          </p>
          <p className="text-[10px] text-muted dark:text-gray-500 font-medium">Smart People. Smarter Business.</p>
        </div>
      )}
    </div>
  );
}
