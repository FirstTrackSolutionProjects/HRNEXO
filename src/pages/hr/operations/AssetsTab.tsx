import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Edit2, Laptop, Plus, RotateCcw, UserPlus, X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, FormInput, FormSelect, SlideOverDrawer, StatusBadge, type Column } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiError } from '@/lib/api';
import { hrAssetsApi, hrEmployeesApi } from '@/lib/hrApi';
import type { AssetAllocationHistoryRow, AssetRow, EmployeeRow, PendingReturnRow } from '@/types/hr';
import { formatDate } from '@/utils/format';

interface AssetsTabProps {
  canWrite: boolean;
  onError: (msg: string | null) => void;
}

export function AssetsTab({ canWrite, onError }: AssetsTabProps) {
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [pendingReturns, setPendingReturns] = useState<PendingReturnRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editAsset, setEditAsset] = useState<AssetRow | null>(null);
  const [tag, setTag] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('LAPTOP');
  const [serial, setSerial] = useState('');
  const [assetStatus, setAssetStatus] = useState<'AVAILABLE' | 'UNDER_REPAIR' | 'RETIRED' | 'LOST'>('AVAILABLE');

  const [detailAsset, setDetailAsset] = useState<{ asset: AssetRow; history: AssetAllocationHistoryRow[] } | null>(null);

  const [allocAsset, setAllocAsset] = useState<AssetRow | null>(null);
  const [allocEmpId, setAllocEmpId] = useState('');

  const [retAllocId, setRetAllocId] = useState<number | null>(null);
  const [retCond, setRetCond] = useState('GOOD');
  const [retRecovery, setRetRecovery] = useState('0');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, pending, empRes] = await Promise.all([
        hrAssetsApi.list({
          page,
          limit: 15,
          status: statusFilter || undefined,
          q: debouncedSearch || undefined,
        }),
        hrAssetsApi.pendingReturns(),
        hrEmployeesApi.list({ page: 1, limit: 100 }),
      ]);
      setAssets(list.data);
      setTotal(list.meta.total);
      setPendingReturns(pending);
      setEmployees(empRes.data);
      if (!allocEmpId && empRes.data[0]) setAllocEmpId(String(empRes.data[0].id));
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to load assets.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch, allocEmpId, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateModal = () => {
    setEditAsset(null);
    setTag('');
    setName('');
    setCategory('LAPTOP');
    setSerial('');
    setAssetStatus('AVAILABLE');
    setCreateOpen(true);
  };

  const openEditModal = (a: AssetRow) => {
    setEditAsset(a);
    setTag(a.asset_tag);
    setName(a.name);
    setCategory(a.category);
    setSerial(a.serial_no ?? '');
    setAssetStatus(a.status === 'ALLOCATED' ? 'AVAILABLE' : a.status);
    setCreateOpen(true);
  };

  const openDetail = async (a: AssetRow) => {
    const res = await hrAssetsApi.get(a.id);
    setDetailAsset(res);
  };

  const saveAsset = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editAsset) {
        await hrAssetsApi.update(editAsset.id, {
          name: name.trim(),
          category,
          serial_no: serial.trim() || undefined,
          ...(editAsset.status !== 'ALLOCATED' ? { status: assetStatus } : {}),
        });
      } else {
        await hrAssetsApi.create({ asset_tag: tag.trim(), name: name.trim(), category, serial_no: serial.trim() || undefined });
      }
      setCreateOpen(false); setEditAsset(null); setTag(''); setName(''); setSerial('');
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to save asset.');
    } finally {
      setBusy(false);
    }
  };

  const allocate = async (e: FormEvent) => {
    e.preventDefault();
    if (!allocAsset || !allocEmpId) return;
    setBusy(true);
    try {
      await hrAssetsApi.allocate(allocAsset.id, { employee_id: Number(allocEmpId) });
      setAllocAsset(null);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to allocate asset.');
    } finally {
      setBusy(false);
    }
  };

  const submitReturn = async (e: FormEvent) => {
    e.preventDefault();
    if (!retAllocId) return;
    setBusy(true);
    try {
      await hrAssetsApi.returnAllocation(retAllocId, { return_condition: retCond, recovery_amount: Number(retRecovery || 0) });
      setRetAllocId(null);
      await load();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to record return.');
    } finally {
      setBusy(false);
    }
  };

  const cols: Column<AssetRow>[] = [
    {
      key: 'asset_tag',
      header: 'Asset',
      render: (a) => (
        <div>
          <p className="font-medium text-primary dark:text-gray-100">{a.name}</p>
          <p className="text-xs font-mono text-muted">{a.asset_tag} · {a.category} {a.serial_no ? `· ${a.serial_no}` : ''}</p>
        </div>
      ),
    },
    { key: 'assigned_to', header: 'Assigned To', render: (a) => <span className="text-xs">{a.assigned_to ?? '—'}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge tone={a.status === 'AVAILABLE' ? 'success' : a.status === 'ALLOCATED' ? 'brand' : 'warning'}>{a.status}</StatusBadge>,
    },
    ...(canWrite
      ? [{
          key: 'actions',
          header: '',
          align: 'right' as const,
          render: (a: AssetRow) => (
            <div className="flex justify-end gap-1.5" onClick={(ev) => ev.stopPropagation()}>
              <Button size="sm" variant="ghost" onClick={() => openEditModal(a)} title="Edit Asset"><Edit2 size={13} /></Button>
              {a.status === 'AVAILABLE' && (
                <Button size="sm" variant="outline" onClick={() => setAllocAsset(a)} leftIcon={<UserPlus size={13} />}>Allocate</Button>
              )}
            </div>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {pendingReturns.length > 0 && (
        <Card title="Pending Exit Asset Returns" subtitle="Unreturned items held by exiting/exited employees (feeds FnF recovery)" action={<AlertTriangle size={16} className="text-warning" />}>
          <div className="divide-y divide-border dark:divide-gray-800 text-xs">
            {pendingReturns.map((p) => (
              <div key={p.allocation_id} className="py-2.5 flex items-center justify-between gap-3">
                <span><strong>{p.first_name} {p.last_name}</strong> ({p.status}) holds <span className="font-mono">{p.asset_tag}</span> — {p.asset_name}</span>
                {canWrite && (
                  <Button size="sm" variant="secondary" onClick={() => setRetAllocId(p.allocation_id)} leftIcon={<RotateCcw size={12} />}>
                    Return / Recover
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card
        padded={false}
        title="Asset Inventory"
        subtitle={`${total} tracked assets`}
        action={
          <div className="flex items-center gap-2">
            <div className="w-36">
              <FormSelect
                value={statusFilter}
                onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}
                options={[
                  { label: 'All statuses', value: '' },
                  { label: 'AVAILABLE', value: 'AVAILABLE' },
                  { label: 'ALLOCATED', value: 'ALLOCATED' },
                  { label: 'UNDER_REPAIR', value: 'UNDER_REPAIR' },
                  { label: 'RETIRED', value: 'RETIRED' },
                  { label: 'LOST', value: 'LOST' },
                ]}
              />
            </div>
            {canWrite && <Button size="sm" leftIcon={<Plus size={14} />} onClick={openCreateModal}>Add Asset</Button>}
          </div>
        }
      >
        <DataTable
          columns={cols}
          rows={assets}
          rowKey={(a) => String(a.id)}
          onRowClick={openDetail}
          searchQuery={search}
          onSearchChange={(q) => { setPage(1); setSearch(q); }}
          searchPlaceholder="Search tag, name, or serial…"
          loading={loading}
          pagination={{ page, limit: 15, total, onPageChange: setPage }}
          emptyState={<EmptyState icon={<Laptop size={20} />} title="No assets yet" />}
        />
      </Card>

      {createOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCreateOpen(false)} />
          <form onSubmit={saveAsset} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <div className="flex justify-between"><h3 className="text-base font-semibold">{editAsset ? `Edit ${editAsset.asset_tag}` : 'Register Company Asset'}</h3><button type="button" onClick={() => setCreateOpen(false)}><X size={18} /></button></div>
            <FormInput label="Asset Tag" required disabled={Boolean(editAsset)} value={tag} onChange={(e) => setTag(e.target.value)} placeholder="AST-001" className="font-mono" />
            <FormInput label="Name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="MacBook Pro 14" />
            <FormSelect label="Category" value={category} onChange={(e) => setCategory(e.target.value)} options={[
              { label: 'Laptop', value: 'LAPTOP' }, { label: 'Monitor', value: 'MONITOR' }, { label: 'Mobile', value: 'MOBILE' }, { label: 'Access Card', value: 'ACCESS_CARD' }, { label: 'Other', value: 'OTHER' },
            ]} />
            <FormInput label="Serial No." value={serial} onChange={(e) => setSerial(e.target.value)} className="font-mono" />
            {editAsset && editAsset.status !== 'ALLOCATED' && (
              <FormSelect label="Status" value={assetStatus} onChange={(e) => setAssetStatus(e.target.value as typeof assetStatus)} options={[
                { label: 'AVAILABLE', value: 'AVAILABLE' }, { label: 'UNDER_REPAIR', value: 'UNDER_REPAIR' }, { label: 'RETIRED', value: 'RETIRED' }, { label: 'LOST', value: 'LOST' },
              ]} />
            )}
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button type="submit" variant="secondary" isLoading={busy}>{editAsset ? 'Save Changes' : 'Create'}</Button></div>
          </form>
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(detailAsset)}
        onClose={() => setDetailAsset(null)}
        title={detailAsset ? `${detailAsset.asset.name} (${detailAsset.asset.asset_tag})` : 'Asset Details'}
        subtitle={detailAsset ? `${detailAsset.asset.category}${detailAsset.asset.serial_no ? ` · S/N ${detailAsset.asset.serial_no}` : ''}` : ''}
      >
        {detailAsset && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge tone={detailAsset.asset.status === 'AVAILABLE' ? 'success' : detailAsset.asset.status === 'ALLOCATED' ? 'brand' : 'warning'}>
                {detailAsset.asset.status}
              </StatusBadge>
              {canWrite && detailAsset.asset.status === 'AVAILABLE' && (
                <Button size="sm" variant="outline" onClick={() => { setAllocAsset(detailAsset.asset); setDetailAsset(null); }}>Allocate</Button>
              )}
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-muted mb-2">Allocation History</h4>
              {detailAsset.history.length === 0 ? (
                <p className="text-muted">Never allocated.</p>
              ) : (
                <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
                  {detailAsset.history.map((h) => (
                    <div key={h.id} className="px-4 py-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{h.employee_name ?? `Employee #${h.employee_id}`}</p>
                        <p className="text-muted font-mono">
                          Allocated {formatDate(h.allocated_on)}{h.returned_on ? ` · Returned ${formatDate(h.returned_on)} (${h.return_condition})` : ' · Currently held'}
                        </p>
                      </div>
                      {canWrite && !h.returned_on && (
                        <Button size="sm" variant="outline" onClick={() => { setRetAllocId(h.id); setDetailAsset(null); }}>Return</Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {allocAsset && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setAllocAsset(null)} />
          <form onSubmit={allocate} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">Allocate {allocAsset.asset_tag}</h3>
            <FormSelect label="Employee" required value={allocEmpId} onChange={(e) => setAllocEmpId(e.target.value)} options={employees.map((e) => ({ label: `${e.first_name} ${e.last_name} (${e.employee_code})`, value: String(e.id) }))} />
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setAllocAsset(null)}>Cancel</Button><Button type="submit" variant="secondary" isLoading={busy}>Allocate</Button></div>
          </form>
        </div>
      )}

      {retAllocId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setRetAllocId(null)} />
          <form onSubmit={submitReturn} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">Record Asset Return</h3>
            <FormSelect label="Condition" value={retCond} onChange={(e) => setRetCond(e.target.value)} options={[
              { label: 'Good', value: 'GOOD' }, { label: 'Damaged', value: 'DAMAGED' }, { label: 'Lost', value: 'LOST' },
            ]} />
            <FormInput label="Recovery Amount (INR — deducted in FnF)" type="number" min={0} value={retRecovery} onChange={(e) => setRetRecovery(e.target.value)} />
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setRetAllocId(null)}>Cancel</Button><Button type="submit" variant="secondary" isLoading={busy}>Confirm Return</Button></div>
          </form>
        </div>
      )}
    </div>
  );
}
