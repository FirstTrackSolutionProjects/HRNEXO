import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, FileText, Save, Send } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, StatusBadge, type Column } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { hrDocumentsApi, hrEmployeesApi } from '@/lib/hrApi';
import type { EmployeeRow, GeneratedDocumentRow, LetterTemplatesResponse } from '@/types/hr';
import { formatDateTime } from '@/utils/format';

interface DocumentsTabProps {
  canWrite: boolean;
  onError: (msg: string | null) => void;
  onInfo: (msg: string | null) => void;
}

const DOC_TYPES = ['APPRAISAL_LETTER', 'REVISION_LETTER', 'WARNING_LETTER', 'RELIEVING_LETTER', 'EXPERIENCE_LETTER', 'OFFER_LETTER'] as const;

export function DocumentsTab({ canWrite, onError, onInfo }: DocumentsTabProps) {
  const [docs, setDocs] = useState<GeneratedDocumentRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [templates, setTemplates] = useState<LetterTemplatesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [docType, setDocType] = useState<string>('APPRAISAL_LETTER');
  const [empId, setEmpId] = useState('');
  const [offerId, setOfferId] = useState('');
  const [warningReason, setWarningReason] = useState('');
  const [sendEmail, setSendEmail] = useState(false);

  const [tplDocType, setTplDocType] = useState<string>('APPRAISAL_LETTER');
  const [tplName, setTplName] = useState('Default Custom');
  const [tplBody, setTplBody] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dList, empRes, tpl] = await Promise.all([
        hrDocumentsApi.list(),
        hrEmployeesApi.list({ page: 1, limit: 100 }),
        hrDocumentsApi.templates(),
      ]);
      setDocs(dList);
      setEmployees(empRes.data);
      if (!empId && empRes.data[0]) setEmpId(String(empRes.data[0].id));
      setTemplates(tpl);
      setTplBody(tpl.custom.find((c) => c.doc_type === tplDocType)?.body ?? tpl.defaults[tplDocType] ?? '');
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to load documents.');
    } finally {
      setLoading(false);
    }
  }, [empId, tplDocType, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const onTplTypeChange = (nextType: string) => {
    setTplDocType(nextType);
    if (templates) {
      setTplBody(templates.custom.find((c) => c.doc_type === nextType)?.body ?? templates.defaults[nextType] ?? '');
    }
  };

  const generate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onError(null);
    onInfo(null);
    try {
      const created = await hrDocumentsApi.generate({
        doc_type: docType,
        employee_id: docType === 'OFFER_LETTER' ? undefined : Number(empId),
        offer_id: docType === 'OFFER_LETTER' ? Number(offerId) : undefined,
        extra: docType === 'WARNING_LETTER' ? { warning_reason: warningReason } : undefined,
        send_email: sendEmail,
      });
      onInfo(`Generated "${created.title}".`);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to generate PDF letter.');
    } finally {
      setBusy(false);
    }
  };

  const saveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onError(null);
    try {
      await hrDocumentsApi.saveTemplate({ doc_type: tplDocType, name: tplName.trim(), body: tplBody, is_default: true });
      onInfo(`Saved default ${tplDocType} template.`);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to save template.');
    } finally {
      setBusy(false);
    }
  };

  const downloadDoc = async (d: GeneratedDocumentRow) => {
    const blob = await hrDocumentsApi.download(d.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${d.title}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cols: Column<GeneratedDocumentRow>[] = [
    { key: 'title', header: 'Document', render: (d) => <div><p className="font-medium">{d.title}</p><p className="text-xs font-mono text-muted">{d.doc_type}</p></div> },
    { key: 'emailed_at', header: 'Email', render: (d) => <StatusBadge tone={d.emailed_at ? 'success' : 'neutral'}>{d.emailed_at ? 'Emailed' : 'PDF Only'}</StatusBadge> },
    { key: 'created_at', header: 'Generated', render: (d) => <span className="font-mono text-xs text-muted">{formatDateTime(d.created_at)}</span> },
    { key: 'actions', header: '', align: 'right', render: (d) => <Button size="sm" variant="outline" onClick={() => downloadDoc(d)} leftIcon={<Download size={13} />}>PDF</Button> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {canWrite && (
          <Card title="1-Click PDF Letter Generator" subtitle="Uses company letterhead and {{placeholder}} template">
            <form onSubmit={generate} className="space-y-3">
              <FormSelect label="Letter Type" value={docType} onChange={(e) => setDocType(e.target.value)} options={DOC_TYPES.map((t) => ({ label: t.replace(/_/g, ' '), value: t }))} />
              {docType === 'OFFER_LETTER' ? (
                <FormInput label="Offer ID" type="number" required value={offerId} onChange={(e) => setOfferId(e.target.value)} />
              ) : (
                <FormSelect label="Employee" required value={empId} onChange={(e) => setEmpId(e.target.value)} options={employees.map((e) => ({ label: `${e.first_name} ${e.last_name} (${e.employee_code})`, value: String(e.id) }))} />
              )}
              {docType === 'WARNING_LETTER' && (
                <FormInput label="Warning Reason" required value={warningReason} onChange={(e) => setWarningReason(e.target.value)} />
              )}
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
                Email PDF directly to recipient
              </label>
              <Button type="submit" variant="secondary" isLoading={busy} leftIcon={<Send size={14} />}>Generate PDF</Button>
            </form>
          </Card>
        )}

        {canWrite && (
          <Card title="Letter Template Editor" subtitle="Blank lines separate paragraphs; supports {{employee_name}}, {{company_name}}, {{effective_date}}, {{new_ctc}}">
            <form onSubmit={saveTemplate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <FormSelect label="Template Type" value={tplDocType} onChange={(e) => onTplTypeChange(e.target.value)} options={DOC_TYPES.map((t) => ({ label: t.replace(/_/g, ' '), value: t }))} />
                <FormInput label="Template Name" required value={tplName} onChange={(e) => setTplName(e.target.value)} />
              </div>
              <textarea
                rows={5}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                className="w-full rounded-lg border border-border dark:border-gray-700 bg-card dark:bg-gray-900 p-3 text-xs font-mono outline-none focus:border-brand-500"
              />
              <Button type="submit" variant="outline" size="sm" isLoading={busy} leftIcon={<Save size={14} />}>Save Default Template</Button>
            </form>
          </Card>
        )}
      </div>

      <Card padded={false} title="Generated Documents" subtitle={`${docs.length} PDF letters & payslips`}>
        <DataTable columns={cols} rows={docs} rowKey={(d) => String(d.id)} loading={loading} emptyState={<EmptyState icon={<FileText size={20} />} title="No generated letters yet" />} />
      </Card>
    </div>
  );
}
