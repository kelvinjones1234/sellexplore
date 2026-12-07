const pulse = "bg-[#eceff1] animate-pulse motion-reduce:animate-none";

export default function OrderDetailLoading() {
  return (
    <div
      role="status"
      aria-label="Loading order details"
      className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-4 md:space-y-5 min-w-0"
    >
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-full shrink-0 ${pulse}`} />
          <div className={`h-7 w-48 max-w-full rounded-[8px] ${pulse}`} />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className={`h-7 sm:h-8 w-20 sm:w-24 rounded-full ${pulse}`} />
          <div className={`h-7 sm:h-8 w-24 sm:w-28 rounded-full ${pulse}`} />
        </div>
      </div>

      {/* Hero Order Command Strip Skeleton */}
      <div className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className={`h-3 w-20 rounded ${pulse}`} />
            <div className={`h-9 w-36 rounded-[8px] ${pulse}`} />
            <div className={`h-4 w-56 max-w-full rounded ${pulse}`} />
          </div>
          <div className="flex items-center gap-2">
            <div className={`h-7 w-24 rounded-full ${pulse}`} />
            <div className={`h-7 w-20 rounded-full ${pulse}`} />
          </div>
        </div>
        <div className="hidden md:flex items-center justify-between gap-4 px-5 py-3.5 bg-[#f8f9fa] border-t border-[#ebebeb]">
          <div className={`h-4 w-80 rounded ${pulse}`} />
          <div className="flex items-center gap-2">
            <div className={`h-10 w-28 rounded-full ${pulse}`} />
            <div className={`h-10 w-32 rounded-full ${pulse}`} />
          </div>
        </div>
      </div>

      {/* Main 2-Column Split: 7-col Items + 5-col Unified Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        <div className="lg:col-span-7 rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden min-w-0">
          <div className="px-4 sm:px-5 py-4 border-b border-[#ebebeb] flex items-center justify-between gap-2">
            <div className={`h-5 w-28 rounded ${pulse}`} />
            <div className={`h-4 w-24 rounded ${pulse}`} />
          </div>

          <div className="divide-y divide-[#ebebeb]">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="px-4 sm:px-5 py-3.5 flex items-start gap-3.5"
              >
                <div
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-[12px] shrink-0 ${pulse}`}
                />
                <div className="flex-1 min-w-0 space-y-2 pt-0.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className={`h-4 w-44 max-w-full rounded ${pulse}`} />
                    <div className={`h-4 w-20 rounded shrink-0 ${pulse}`} />
                  </div>
                  <div className={`h-5 w-20 rounded-[6px] ${pulse}`} />
                  <div className={`h-3.5 w-28 rounded ${pulse}`} />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#f8f9fa] border-t border-[#ebebeb] px-4 sm:px-5 py-4 space-y-2.5">
            <div className="flex justify-between">
              <div className={`h-4 w-20 rounded ${pulse}`} />
              <div className={`h-4 w-24 rounded ${pulse}`} />
            </div>
            <div className="flex justify-between">
              <div className={`h-4 w-24 rounded ${pulse}`} />
              <div className={`h-4 w-20 rounded ${pulse}`} />
            </div>
            <div className="pt-2.5 border-t border-[#ebebeb] flex justify-between items-center">
              <div className={`h-5 w-16 rounded ${pulse}`} />
              <div className={`h-6 w-28 rounded ${pulse}`} />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[20px] bg-[#ffffff] border border-[#ebebeb] divide-y divide-[#ebebeb] min-w-0">
          <div className="p-4 sm:p-5 space-y-3.5">
            <div className={`h-3 w-20 rounded ${pulse}`} />
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full shrink-0 ${pulse}`} />
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className={`h-4 w-32 rounded ${pulse}`} />
                <div className={`h-3.5 w-28 rounded ${pulse}`} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className={`h-11 flex-1 rounded-full ${pulse}`} />
              <div className={`h-11 w-20 rounded-full ${pulse}`} />
              <div className={`h-11 w-11 rounded-full ${pulse}`} />
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            <div className={`h-3 w-20 rounded ${pulse}`} />
            <div className="grid grid-cols-2 gap-3">
              <div className={`h-10 rounded ${pulse}`} />
              <div className={`h-10 rounded ${pulse}`} />
            </div>
            <div className={`h-10 w-full rounded ${pulse}`} />
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            <div className={`h-3 w-28 rounded ${pulse}`} />
            <div className="space-y-2.5">
              <div className={`h-5 w-full rounded ${pulse}`} />
              <div className={`h-5 w-full rounded ${pulse}`} />
              <div className={`h-5 w-3/4 rounded ${pulse}`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
