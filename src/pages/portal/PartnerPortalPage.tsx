import { Briefcase, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { PartnerComplianceView } from './PartnerComplianceView';
import { PartnerHiringView } from './PartnerHiringView';

export function PartnerPortalPage() {
  const { user, partnerType, tenant } = useAuth();
  const isCa = partnerType === 'COMPLIANCE_CA';

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-brand-100 bg-brand-50/60 dark:border-brand-800 dark:bg-brand-900/20 px-5 py-4 flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-brand-500 text-white flex items-center justify-center shrink-0">
          {isCa ? <ShieldCheck size={18} /> : <Briefcase size={18} />}
        </div>
        <div>
          <p className="text-sm font-semibold text-brand-800 dark:text-brand-100">
            {isCa ? 'Compliance / CA Partner Portal' : 'Hiring Partner Portal'} — {user?.full_name}
          </p>
          <p className="text-xs text-brand-700/80 dark:text-brand-200/70">
            Strictly siloed external workspace for {tenant?.name ?? 'client company'}. Internal employee and salary data cannot be accessed.
          </p>
        </div>
      </div>

      {isCa ? <PartnerComplianceView /> : <PartnerHiringView />}
    </div>
  );
}
