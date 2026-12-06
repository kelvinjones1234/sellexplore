export default function CloneCatalogLoading() {
  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-12 space-y-4 sm:space-y-5 min-w-0">
      {/* Supplier Header Skeleton */}
      <div className="dash-card overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-[12px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="h-3 w-28 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
              <div className="h-5 w-44 max-w-full rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-36 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
          <div className="h-8 w-40 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none shrink-0" />
        </div>
        <div className="px-4 sm:px-5 py-3 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/70">
          <div className="h-4 w-3/4 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
      </div>

      {/* 12-Column Responsive Workbench Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Control Panel Skeleton */}
        <div className="order-1 lg:order-2 lg:col-span-5 xl:col-span-4 dash-card overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between">
            <div className="h-5 w-32 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-20 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="px-4 sm:px-5 py-2.5 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
            <div className="h-4 w-56 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="p-4 sm:p-5 space-y-4">
            <div className="h-10 w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="h-10 w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="h-10 w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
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

        {/* Catalog Toolbar + Product Grid Skeleton */}
        <div className="order-2 lg:order-1 lg:col-span-7 xl:col-span-8 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="h-5 w-40 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-9 w-full sm:w-56 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="dash-card p-1.5 sm:p-2 space-y-2 rounded-[14px] sm:rounded-[16px]"
              >
                <div className="aspect-square w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                <div className="px-1 space-y-1.5 pb-1">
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
