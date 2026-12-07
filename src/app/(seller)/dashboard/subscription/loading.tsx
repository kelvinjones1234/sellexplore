const pulse = "bg-[#eceff1] animate-pulse motion-reduce:animate-none";

export default function SubscriptionLoading() {
  return (
    <div
      role="status"
      aria-label="Loading subscription plans"
      className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-5 md:space-y-6"
    >
      <div className="space-y-2">
        <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
        <div className={`h-4 w-72 max-w-full rounded-[6px] ${pulse}`} />
      </div>

      {/* Active Plan Overview Skeleton */}
      <div className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2">
              <div className={`h-3.5 w-24 rounded ${pulse}`} />
              <div className={`h-5 w-16 rounded-full ${pulse}`} />
            </div>
            <div className={`h-7 w-36 rounded-[8px] ${pulse}`} />
            <div className={`h-4 w-64 max-w-full rounded ${pulse}`} />
          </div>
          <div className={`h-10 w-full sm:w-48 rounded-full shrink-0 ${pulse}`} />
        </div>
        <div className="px-4 sm:px-5 py-3.5 bg-[#f8f9fa] border-t border-[#ebebeb] grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className={`h-3 w-24 rounded ${pulse}`} />
              <div className={`h-4 w-36 rounded ${pulse}`} />
            </div>
          ))}
        </div>
      </div>

      {/* Billing Cycle & Plan Cards Skeleton */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className={`h-5 w-36 rounded ${pulse}`} />
            <div className={`h-4 w-64 max-w-full rounded ${pulse}`} />
          </div>
          <div className={`h-11 w-full md:w-72 rounded-full ${pulse}`} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <div className={`h-5 w-20 rounded ${pulse}`} />
                  <div className={`h-3.5 w-44 rounded ${pulse}`} />
                </div>
                <div className={`h-5 w-24 rounded-full ${pulse}`} />
              </div>
              <div className={`h-9 w-32 rounded-[8px] ${pulse}`} />
              <div className="space-y-2.5 pt-4 border-t border-[#ebebeb]">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className={`h-4 w-full rounded ${pulse}`} />
                ))}
              </div>
              <div className={`h-11 w-full rounded-full ${pulse}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
