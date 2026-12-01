export default function AdminTemplatesLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-36 rounded-md bg-[var(--dash-surface-inset)]" />
          <div className="h-4 w-72 max-w-full rounded-md bg-[var(--dash-surface-inset)]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-32 rounded-full bg-[var(--dash-surface-inset)]" />
          <div className="h-9 w-32 rounded-full bg-[var(--dash-surface-inset)]" />
        </div>
      </div>

      {/* 4 KPI cards skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="dash-card p-4 space-y-2.5">
            <div className="h-3 w-20 rounded bg-[var(--dash-surface-inset)]" />
            <div className="h-7 w-14 rounded bg-[var(--dash-surface-inset)]" />
            <div className="h-3 w-28 rounded bg-[var(--dash-surface-inset)]" />
          </div>
        ))}
      </div>

      {/* Workbench skeleton */}
      <div className="dash-card overflow-hidden">
        <div className="h-12 px-5 border-b border-[var(--dash-border)] flex items-center gap-4">
          <div className="h-4 w-24 rounded bg-[var(--dash-surface-inset)]" />
          <div className="h-4 w-24 rounded bg-[var(--dash-surface-inset)]" />
        </div>
        <div className="p-4 border-b border-[var(--dash-border)] grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="h-10 rounded-[10px] bg-[var(--dash-surface-inset)]" />
          <div className="h-10 rounded-[10px] bg-[var(--dash-surface-inset)]" />
          <div className="h-10 rounded-[10px] bg-[var(--dash-surface-inset)]" />
          <div className="h-10 rounded-[10px] bg-[var(--dash-surface-inset)]" />
        </div>
        <div className="divide-y divide-[var(--dash-border)]">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-14 rounded-[8px] bg-[var(--dash-surface-inset)] shrink-0" />
                <div className="space-y-2">
                  <div className="h-4 w-40 rounded bg-[var(--dash-surface-inset)]" />
                  <div className="h-3 w-28 rounded bg-[var(--dash-surface-inset)]" />
                </div>
              </div>
              <div className="h-6 w-20 rounded-full bg-[var(--dash-surface-inset)]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
