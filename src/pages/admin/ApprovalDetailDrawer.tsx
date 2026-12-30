import { useState } from 'react';
import { Check, Clock, Lock, X } from 'lucide-react';
import { Button, ConfirmModal, FormInput, SlideOverDrawer, StatusBadge } from '@/components/ui';
import type { ApprovalRequestRow } from '@/types';
import { formatDateTime } from '@/utils/format';

interface ApprovalDetailDrawerProps {
  approval: ApprovalRequestRow | null;
  onClose: () => void;
  onDecide: (id: number, decision: 'APPROVED' | 'REJECTED', remarks?: string) => Promise<void>;
}

function parseSummary(raw: ApprovalRequestRow['summary_data']): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { value: raw };
  }
}

export function ApprovalDetailDrawer({ approval, onClose, onDecide }: ApprovalDetailDrawerProps) {
  const [remarks, setRemarks] = useState('');
  const [pendingDecision, setPendingDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const summary = approval ? parseSummary(approval.summary_data) : null;

  const confirmAction = async () => {
    if (!approval || !pendingDecision) return;
    setSubmitting(true);
    try {
      await onDecide(approval.id, pendingDecision, remarks.trim() || undefined);
      setPendingDecision(null);
      setRemarks('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SlideOverDrawer
        open={Boolean(approval)}
        onClose={onClose}
        title={approval?.title}
        subtitle={approval ? `${approval.request_type} · #${approval.id}` : ''}
        footer={
          approval?.status === 'PENDING' ? (
            <div className="flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => setPendingDecision('REJECTED')}
                leftIcon={<X size={15} className="text-error" />}
              >
                Reject
              </Button>
              <Button
                variant={approval.request_type === 'PAYROLL_SIGNOFF' ? 'primary' : 'secondary'}
                onClick={() => setPendingDecision('APPROVED')}
                leftIcon={approval.request_type === 'PAYROLL_SIGNOFF' ? <Lock size={15} /> : <Check size={15} />}
              >
                {approval.request_type === 'PAYROLL_SIGNOFF' ? 'Approve & Sign Off' : 'Approve'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {approval && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={approval.request_type === 'PAYROLL_SIGNOFF' ? 'accent' : 'brand'}>
                {approval.request_type}
              </StatusBadge>
              <StatusBadge
                tone={
                  approval.status === 'APPROVED'
                    ? 'success'
                    : approval.status === 'REJECTED'
                      ? 'error'
                      : 'warning'
                }
                dot={approval.status === 'PENDING'}
              >
                {approval.status}
              </StatusBadge>
              {Boolean(approval.overdue) && <StatusBadge tone="error">SLA Overdue</StatusBadge>}
            </div>

            <div className="rounded-xl border border-border dark:border-gray-800 divide-y divide-border dark:divide-gray-800 text-xs">
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-muted">Requested by</span>
                <span className="font-medium">{approval.requested_by}</span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-muted">Requested at</span>
                <span className="font-mono">{formatDateTime(approval.requested_at)}</span>
              </div>
              {approval.sla_due_at && (
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-muted inline-flex items-center gap-1">
                    <Clock size={12} /> SLA deadline
                  </span>
                  <span className="font-mono">{formatDateTime(approval.sla_due_at)}</span>
                </div>
              )}
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-muted">Target entity</span>
                <span className="font-mono">
                  {approval.entity} #{approval.entity_id}
                </span>
              </div>
              {approval.decided_by && (
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-muted">Decided by</span>
                  <span>
                    {approval.decided_by} ({formatDateTime(approval.decided_at)})
                  </span>
                </div>
              )}
            </div>

            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">Payload Summary</h4>
              {summary && Object.keys(summary).length > 0 ? (
                <div className="rounded-xl border border-border dark:border-gray-800 divide-y divide-border dark:divide-gray-800">
                  {Object.entries(summary).map(([key, val]) => (
                    <div key={key} className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs">
                      <span className="text-muted font-mono">{key}</span>
                      <span className="font-medium font-mono text-primary dark:text-gray-100 text-right">
                        {val == null ? '—' : typeof val === 'object' ? JSON.stringify(val) : String(val)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">No extra summary payload attached.</p>
              )}
            </section>

            {approval.status === 'PENDING' ? (
              <FormInput
                label="Decision remarks (optional)"
                placeholder="Add context for HR and audit log…"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            ) : (
              approval.decision_remarks && (
                <div className="rounded-xl border border-border dark:border-gray-800 p-3.5 text-xs">
                  <p className="text-muted mb-1">Decision remarks</p>
                  <p className="text-primary dark:text-gray-100">{approval.decision_remarks}</p>
                </div>
              )
            )}
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmModal
        open={Boolean(pendingDecision)}
        title={pendingDecision === 'APPROVED' ? 'Confirm Approval' : 'Confirm Rejection'}
        tone={pendingDecision === 'REJECTED' || approval?.request_type === 'TERMINATION' ? 'danger' : 'primary'}
        confirmLabel={pendingDecision === 'APPROVED' ? 'Approve' : 'Reject'}
        isLoading={submitting}
        onConfirm={confirmAction}
        onCancel={() => setPendingDecision(null)}
        message={
          approval ? (
            <>
              You are about to <strong>{pendingDecision === 'APPROVED' ? 'approve' : 'reject'}</strong>{' '}
              <strong>{approval.title}</strong> ({approval.request_type}). This action is recorded in the audit log.
            </>
          ) : (
            ''
          )
        }
      />
    </>
  );
}
