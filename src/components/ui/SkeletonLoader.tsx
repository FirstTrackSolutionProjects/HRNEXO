export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-200/80 dark:bg-gray-800 ${className}`}
      aria-hidden="true"
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2.5 flex-1">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="divide-y divide-border/60 dark:divide-gray-800/60">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="px-5 py-3.5 flex items-center gap-4">
          {Array.from({ length: columns }).map((__, cIdx) => (
            <Skeleton
              key={cIdx}
              className={`h-4 ${cIdx === 0 ? 'w-1/3' : cIdx === columns - 1 ? 'w-16 ml-auto' : 'w-1/5'}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-[1400px] mx-auto">
      <div className="space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
      </div>
      <div className="bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border dark:border-gray-800">
          <Skeleton className="h-4 w-40" />
        </div>
        <TableSkeleton rows={6} columns={4} />
      </div>
    </div>
  );
}
