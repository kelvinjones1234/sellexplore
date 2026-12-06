export default function CloneCatalogLoading() {
  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 pt-4 sm:pt-7 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-12 space-y-5 sm:space-y-6 min-w-0">
      {/* Supplier Header Skeleton */}
      <div className="dash-card !shadow-none overflow-hidden">
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-6 w-40 max-w-full rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                <div className="h-5 w-16 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
              </div>
              <div className="h-4 w-52 max-w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
          <div className="hidden sm:flex items-center pl-5 border-l border-[var(--dash-border)] shrink-0">
            <div className="space-y-1.5 text-right">
              <div className="h-6 w-10 ml-auto rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-24 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        </div>
        <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/70">
          <div className="h-4 w-3/4 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
      </div>

      {/* 12-Column Responsive Workbench Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Control Panel Skeleton */}
        <div className="order-1 lg:order-2 lg:col-span-5 xl:col-span-4 dash-card !shadow-none overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-[var(--dash-border)] flex items-center justify-between">
            <div className="h-5 w-32 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-20 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="px-5 sm:px-6 py-3 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
            <div className="h-4 w-56 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="p-5 sm:p-6 space-y-5">
            <div className="h-10 w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="h-10 w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="h-12 w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="h-9 rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
              <div className="h-9 rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
              <div className="h-9 rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
              <div className="h-9 rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-28 w-full rounded-[12px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="h-12 w-full rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>

        {/* Catalog Toolbar + Borderless Product Grid Skeleton */}
        <div className="order-2 lg:order-1 lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="h-5 w-40 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-12 w-full sm:w-64 rounded-lg bg-[var(--dash-surface)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-[var(--dash-surface)] rounded-[16px] p-2.5 space-y-2.5 border-0 shadow-none"
              >
                <div className="aspect-square w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                <div className="px-1 space-y-2 pb-1">
                  <div className="h-3.5 w-4/5 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-1/2 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
