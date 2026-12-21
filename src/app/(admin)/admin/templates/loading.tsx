export default function AdminTemplatesLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 w-32 rounded-md bg-[var(--dash-surface-inset)]" />
          <div className="h-4 w-80 max-w-full rounded-md bg-[var(--dash-surface-inset)]" />
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <div className="h-11 sm:h-9 sm:w-32 rounded-full bg-[var(--dash-surface-inset)]" />
          <div className="h-11 sm:h-9 sm:w-32 rounded-full bg-[var(--dash-surface-inset)]" />
        </div>
      </div>

      {/* 4 KPI cards skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="dash-card border border-[var(--dash-border)] p-3 sm:p-4 space-y-2"
          >
            <div className="h-3 w-16 rounded bg-[var(--dash-surface-inset)]" />
            <div className="h-7 w-12 rounded bg-[var(--dash-surface-inset)]" />
            <div className="h-3 w-24 rounded bg-[var(--dash-surface-inset)]" />
          </div>
        ))}
      </div>

      {/* Workbench skeleton */}
      <div className="dash-card border border-[var(--dash-border)] overflow-hidden">
        {/* Tabs bar */}
        <div className="h-[46px] px-3.5 sm:px-5 border-b border-[var(--dash-border)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-4 w-24 rounded bg-[var(--dash-surface-inset)]" />
            <div className="h-4 w-24 rounded bg-[var(--dash-surface-inset)]" />
          </div>
          <div className="hidden md:block h-8 w-36 rounded-full bg-[var(--dash-surface-inset)]" />
        </div>

        {/* Status pills + search/filter row */}
        <div className="p-3.5 sm:px-5 border-b border-[var(--dash-border)] space-y-2.5">
          <div className="flex items-center gap-1.5">
            <div className="h-8 w-14 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-8 w-20 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-8 w-16 rounded-full bg-[var(--dash-surface-inset)]" />
          </div>
          <div className="flex flex-col md:flex-row gap-2 md:gap-2.5">
            <div className="h-12 md:flex-1 md:max-w-sm rounded-lg bg-[var(--dash-surface-inset)]" />
            <div className="grid grid-cols-2 md:flex gap-2">
              <div className="h-12 md:w-[190px] rounded-lg bg-[var(--dash-surface-inset)]" />
              <div className="h-12 md:w-[140px] rounded-lg bg-[var(--dash-surface-inset)]" />
            </div>
          </div>
        </div>

        {/* Rows skeleton */}
        <div className="divide-y divide-[var(--dash-border)]">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="p-3.5 sm:px-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 aspect-[4/5] rounded-[8px] bg-[var(--dash-surface-inset)] shrink-0" />
                <div className="space-y-2">
                  <div className="h-4 w-36 rounded bg-[var(--dash-surface-inset)]" />
                  <div className="h-3 w-24 rounded bg-[var(--dash-surface-inset)]" />
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="h-7 w-16 rounded-full bg-[var(--dash-surface-inset)]" />
                <div className="hidden sm:block h-7 w-24 rounded-full bg-[var(--dash-surface-inset)]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
