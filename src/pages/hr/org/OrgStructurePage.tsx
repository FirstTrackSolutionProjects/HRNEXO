import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Building2, Edit2, Plus, Trash2, Award, X } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmModal,
  DataTable,
  EmptyState,
  FormInput,
  StatusBadge,
  type Column,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import { orgApi } from '@/lib/hrApi';
import type { DepartmentRow, DesignationRow } from '@/types/hr';

export function OrgStructurePage() {
  const { role } = useAuth();
  const canEdit = role === 'HR';

  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [designations, setDesignations] = useState<DesignationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deptModal, setDeptModal] = useState<{ mode: 'create' | 'edit'; row?: DepartmentRow } | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptDesc, setDeptDesc] = useState('');

  const [desgModal, setDesgModal] = useState<{ mode: 'create' | 'edit'; row?: DesignationRow } | null>(null);
  const [desgTitle, setDesgTitle] = useState('');
  const [desgGrade, setDesgGrade] = useState('1');
  const [desgDesc, setDesgDesc] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'dept' | 'desg'; id: number; label: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [depts, desgs] = await Promise.all([orgApi.departments(), orgApi.designations()]);
      setDepartments(depts);
      setDesignations(desgs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load organization structure.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDept = (row?: DepartmentRow) => {
    setDeptName(row?.name ?? '');
    setDeptCode(row?.code ?? '');
    setDeptDesc(row?.description ?? '');
    setDeptModal({ mode: row ? 'edit' : 'create', row });
  };

  const openDesg = (row?: DesignationRow) => {
    setDesgTitle(row?.title ?? '');
    setDesgGrade(String(row?.grade_level ?? 1));
    setDesgDesc(row?.description ?? '');
    setDesgModal({ mode: row ? 'edit' : 'create', row });
  };

  const saveDept = async (e: FormEvent) => {
    e.preventDefault();
    if (!deptModal) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        name: deptName.trim(),
        code: deptCode.trim() || undefined,
        description: deptDesc.trim() || undefined,
      };
      if (deptModal.mode === 'create') await orgApi.createDepartment(payload);
      else if (deptModal.row) await orgApi.updateDepartment(deptModal.row.id, payload);
      setDeptModal(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save department.');
    } finally {
      setBusy(false);
    }
  };

  const saveDesg = async (e: FormEvent) => {
    e.preventDefault();
    if (!desgModal) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        title: desgTitle.trim(),
        grade_level: Number(desgGrade) || 1,
        description: desgDesc.trim() || undefined,
      };
      if (desgModal.mode === 'create') await orgApi.createDesignation(payload);
      else if (desgModal.row) await orgApi.updateDesignation(desgModal.row.id, payload);
      setDesgModal(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save designation.');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      if (deleteTarget.kind === 'dept') await orgApi.deleteDepartment(deleteTarget.id);
      else await orgApi.deleteDesignation(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete item (it may be in use).');
    } finally {
      setBusy(false);
    }
  };

  const deptCols: Column<DepartmentRow>[] = [
    {
      key: 'name',
      header: 'Department',
      sortable: true,
      render: (d) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{d.name}</p>
          {d.description && <p className="text-xs text-muted truncate max-w-xs">{d.description}</p>}
        </div>
      ),
    },
    {
      key: 'code',
      header: 'Code',
      render: (d) => <span className="font-mono text-xs text-muted">{d.code ?? '—'}</span>,
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (d) => <StatusBadge tone={d.is_active ? 'success' : 'neutral'}>{d.is_active ? 'Active' : 'Inactive'}</StatusBadge>,
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right' as const,
            render: (d: DepartmentRow) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => openDept(d)} aria-label="Edit department">
                  <Edit2 size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDeleteTarget({ kind: 'dept', id: d.id, label: d.name })}
                  aria-label="Delete department"
                >
                  <Trash2 size={14} className="text-error" />
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  const desgCols: Column<DesignationRow>[] = [
    {
      key: 'title',
      header: 'Designation',
      sortable: true,
      render: (g) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{g.title}</p>
          {g.description && <p className="text-xs text-muted truncate max-w-xs">{g.description}</p>}
        </div>
      ),
    },
    {
      key: 'grade_level',
      header: 'Grade',
      align: 'center',
      sortable: true,
      render: (g) => <StatusBadge tone="brand">L{g.grade_level}</StatusBadge>,
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right' as const,
            render: (g: DesignationRow) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => openDesg(g)} aria-label="Edit designation">
                  <Edit2 size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDeleteTarget({ kind: 'desg', id: g.id, label: g.title })}
                  aria-label="Delete designation"
                >
                  <Trash2 size={14} className="text-error" />
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Organization Structure</h1>
        <p className="text-sm text-muted mt-0.5">Manage departments and job designation grades.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          padded={false}
          title="Departments"
          subtitle={`${departments.length} departments`}
          action={
            canEdit && (
              <Button size="sm" variant="secondary" leftIcon={<Plus size={14} />} onClick={() => openDept()}>
                Add Department
              </Button>
            )
          }
        >
          <DataTable
            columns={deptCols}
            rows={departments}
            rowKey={(d) => String(d.id)}
            loading={loading}
            emptyState={<EmptyState icon={<Building2 size={20} />} title="No departments yet" />}
          />
        </Card>

        <Card
          padded={false}
          title="Designations"
          subtitle={`${designations.length} job grades`}
          action={
            canEdit && (
              <Button size="sm" variant="secondary" leftIcon={<Plus size={14} />} onClick={() => openDesg()}>
                Add Designation
              </Button>
            )
          }
        >
          <DataTable
            columns={desgCols}
            rows={designations}
            rowKey={(g) => String(g.id)}
            loading={loading}
            emptyState={<EmptyState icon={<Award size={20} />} title="No designations yet" />}
          />
        </Card>
      </div>

      {deptModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeptModal(null)} />
          <form onSubmit={saveDept} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{deptModal.mode === 'create' ? 'New Department' : 'Edit Department'}</h3>
              <button type="button" onClick={() => setDeptModal(null)} className="text-muted"><X size={18} /></button>
            </div>
            <FormInput label="Name" required value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="Engineering" />
            <FormInput label="Code" value={deptCode} onChange={(e) => setDeptCode(e.target.value.toUpperCase())} placeholder="ENG" className="font-mono" />
            <FormInput label="Description" value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeptModal(null)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>Save</Button>
            </div>
          </form>
        </div>
      )}

      {desgModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDesgModal(null)} />
          <form onSubmit={saveDesg} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{desgModal.mode === 'create' ? 'New Designation' : 'Edit Designation'}</h3>
              <button type="button" onClick={() => setDesgModal(null)} className="text-muted"><X size={18} /></button>
            </div>
            <FormInput label="Title" required value={desgTitle} onChange={(e) => setDesgTitle(e.target.value)} placeholder="Senior Software Engineer" />
            <FormInput label="Grade Level (1-100)" type="number" min={1} max={100} value={desgGrade} onChange={(e) => setDesgGrade(e.target.value)} />
            <FormInput label="Description" value={desgDesc} onChange={(e) => setDesgDesc(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDesgModal(null)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>Save</Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.label}?`}
        message="This cannot be undone and fails if any employees or jobs reference this item."
        confirmLabel="Delete"
        tone="danger"
        isLoading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
