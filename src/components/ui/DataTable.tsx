import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './SkeletonLoader';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null | undefined;
}

export interface DataTablePagination {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyState?: ReactNode;
  loading?: boolean;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;
  pagination?: DataTablePagination;
  sortKey?: string | null;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (key: string, dir: 'asc' | 'desc') => void;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  emptyState,
  loading = false,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search…',
  pagination,
  sortKey: controlledSortKey,
  sortDir: controlledSortDir,
  onSortChange,
}: DataTableProps<T>) {
  const [internalSortKey, setInternalSortKey] = useState<string | null>(null);
  const [internalSortDir, setInternalSortDir] = useState<'asc' | 'desc'>('asc');

  const activeSortKey = controlledSortKey !== undefined ? controlledSortKey : internalSortKey;
  const activeSortDir = controlledSortDir ?? internalSortDir;

  const alignClass = (a?: 'left' | 'right' | 'center') =>
    a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left';

  const handleSort = (col: Column<T>) => {
    if (!col.sortable) return;
    const nextDir: 'asc' | 'desc' = activeSortKey === col.key && activeSortDir === 'asc' ? 'desc' : 'asc';
    if (onSortChange) {
      onSortChange(col.key, nextDir);
    } else {
      setInternalSortKey(col.key);
      setInternalSortDir(nextDir);
    }
  };

  const sortedRows = useMemo(() => {
    if (!activeSortKey || onSortChange) return rows;
    const col = columns.find((c) => c.key === activeSortKey);
    if (!col) return rows;
    return [...rows].sort((a, b) => {
      const av = col.sortValue ? col.sortValue(a) : (a as Record<string, unknown>)[col.key];
      const bv = col.sortValue ? col.sortValue(b) : (b as Record<string, unknown>)[col.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
      return activeSortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, activeSortKey, activeSortDir, onSortChange]);

  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.limit)) : 1;

  return (
    <div className="min-w-0 w-full">
      {onSearchChange && (
        <div className="px-5 py-3 border-b border-border dark:border-gray-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={searchQuery ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-border dark:border-gray-700 bg-gray-50 dark:bg-gray-800/70 text-sm text-primary dark:text-gray-100 placeholder:text-muted outline-none focus:border-brand-500"
            />
          </div>
          {pagination && (
            <span className="text-xs text-muted font-mono shrink-0">
              {pagination.total} total
            </span>
          )}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} columns={Math.max(3, columns.length)} />
      ) : sortedRows.length === 0 ? (
        typeof emptyState === 'string' ? (
          <EmptyState title={emptyState} />
        ) : (
          emptyState ?? <EmptyState title="No records found" />
        )
      ) : (
        <div className="overflow-x-auto w-full">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-border dark:border-gray-800">
                {columns.map((c) => {
                  const isSorted = activeSortKey === c.key;
                  return (
                    <th
                      key={c.key}
                      className={`px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted dark:text-gray-400 ${alignClass(c.align)} ${c.className ?? ''}`}
                    >
                      {c.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(c)}
                          className="inline-flex items-center gap-1 hover:text-primary dark:hover:text-gray-200 transition-colors"
                        >
                          <span>{c.header}</span>
                          {isSorted ? (
                            activeSortDir === 'asc' ? (
                              <ArrowUp size={13} className="text-brand-500" />
                            ) : (
                              <ArrowDown size={13} className="text-brand-500" />
                            )
                          ) : (
                            <ArrowUpDown size={12} className="opacity-50" />
                          )}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={() => onRowClick?.(row)}
                  className={`border-b border-border/60 dark:border-gray-800/60 transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50' : ''
                  }`}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-5 py-3.5 text-primary dark:text-gray-200 ${alignClass(c.align)} ${c.className ?? ''}`}
                    >
                      {c.render ? c.render(row) : (row as Record<string, ReactNode>)[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.total > 0 && (
        <div className="px-5 py-3 border-t border-border dark:border-gray-800 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span>
            Page <span className="font-mono font-medium text-primary dark:text-gray-200">{pagination.page}</span> of{' '}
            <span className="font-mono font-medium text-primary dark:text-gray-200">{totalPages}</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              className="h-8 px-2.5 rounded-lg border border-border dark:border-gray-700 inline-flex items-center gap-1 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              disabled={pagination.page >= totalPages}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              className="h-8 px-2.5 rounded-lg border border-border dark:border-gray-700 inline-flex items-center gap-1 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
