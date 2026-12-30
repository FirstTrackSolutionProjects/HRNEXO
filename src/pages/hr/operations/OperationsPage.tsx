import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, CalendarClock, CalendarDays, CheckCircle2, FileText, Laptop, Receipt } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { AttendanceOpsTab } from './AttendanceOpsTab';
import { AssetsTab } from './AssetsTab';
import { DocumentsTab } from './DocumentsTab';
import { LeavesOpsTab } from './LeavesOpsTab';
import { ReimbursementsTab } from './ReimbursementsTab';

type OpsTab = 'attendance' | 'leaves' | 'reimbursements' | 'assets' | 'documents';

const TABS: Array<{ id: OpsTab; label: string; icon: typeof CalendarClock }> = [
  { id: 'attendance', label: 'Attendance & Policies', icon: CalendarClock },
  { id: 'leaves', label: 'Leaves & Holidays', icon: CalendarDays },
  { id: 'reimbursements', label: 'Reimbursements', icon: Receipt },
  { id: 'assets', label: 'IT Assets', icon: Laptop },
  { id: 'documents', label: 'PDF Letters', icon: FileText },
];

export function OperationsPage() {
  const { role } = useAuth();
  const canWrite = role === 'HR';
  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get('tab') as OpsTab | null;
  const activeTab: OpsTab = paramTab && TABS.some((t) => t.id === paramTab) ? paramTab : 'attendance';

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const selectTab = (id: OpsTab) => {
    setError(null);
    setInfo(null);
    setSearchParams({ tab: id });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">HR Operations</h1>
        <p className="text-sm text-muted mt-0.5">Attendance policies, leave approvals, expense payouts, IT assets, and PDF letters.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:border-success-700/60 dark:bg-success-700/20 px-4 py-3 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} /> <span>{info}</span>
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-border dark:border-gray-800 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className={`h-10 px-3.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap inline-flex items-center gap-2 transition-colors ${
                active ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted hover:text-primary dark:hover:text-gray-100'
              }`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'attendance' && <AttendanceOpsTab canWrite={canWrite} onError={setError} />}
      {activeTab === 'leaves' && <LeavesOpsTab canWrite={canWrite} onError={setError} onInfo={setInfo} />}
      {activeTab === 'reimbursements' && <ReimbursementsTab canWrite={canWrite} onError={setError} />}
      {activeTab === 'assets' && <AssetsTab canWrite={canWrite} onError={setError} />}
      {activeTab === 'documents' && <DocumentsTab canWrite={canWrite} onError={setError} onInfo={setInfo} />}
    </div>
  );
}
