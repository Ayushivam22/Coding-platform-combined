export function Spinner({ size = "md", className = "" }) {
  const dims =
    size === "sm"
      ? "w-4 h-4 border-2"
      : size === "lg"
      ? "w-7 h-7 border-[2.5px]"
      : "w-5 h-5 border-2";

  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block rounded-full border-current border-t-transparent animate-spin flex-shrink-0 ${dims} ${className}`}
    />
  );
}

export function SkeletonBlock({ className = "" }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-white/[0.06] ${className}`}
    />
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div className="divide-y divide-white/[0.06]">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="px-6 py-4 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <SkeletonBlock className="w-8 h-8 rounded-full flex-shrink-0" />
            <div className="space-y-2 flex-1 max-w-md">
              <SkeletonBlock className="h-3.5 w-2/3 rounded-full" />
              <SkeletonBlock className="h-2.5 w-1/2 rounded-full opacity-70" />
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-4">
            {Array.from({ length: Math.max(1, cols - 2) }).map((__, cIdx) => (
              <SkeletonBlock
                key={cIdx}
                className="h-3 w-16 rounded-full opacity-80"
              />
            ))}
          </div>
          <SkeletonBlock className="h-7 w-24 rounded-full flex-shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-white/[0.07] bg-[#13161c] p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 flex-1">
              <SkeletonBlock className="h-4 w-3/5 rounded-full" />
              <SkeletonBlock className="h-3 w-2/5 rounded-full opacity-70" />
            </div>
            <SkeletonBlock className="h-5 w-16 rounded-full" />
          </div>
          <SkeletonBlock className="h-3 w-full rounded-full opacity-75" />
          <div className="grid grid-cols-2 gap-2.5">
            <SkeletonBlock className="h-3 w-24 rounded-full opacity-70" />
            <SkeletonBlock className="h-3 w-20 rounded-full opacity-70" />
            <SkeletonBlock className="h-3 w-20 rounded-full opacity-70" />
            <SkeletonBlock className="h-3 w-24 rounded-full opacity-70" />
          </div>
          <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between">
            <SkeletonBlock className="h-3 w-28 rounded-full opacity-70" />
            <SkeletonBlock className="h-8 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AppBootSkeleton() {
  return (
    <div className="w-screen h-screen bg-[#0b0d11] text-zinc-200 flex flex-col">
      <div className="h-14 border-b border-white/[0.07] bg-[#0f1217] px-6 sm:px-8 lg:px-10 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <SkeletonBlock className="h-4 w-28 rounded-full" />
          <SkeletonBlock className="h-6 w-20 rounded-full opacity-70" />
          <SkeletonBlock className="h-6 w-20 rounded-full opacity-70" />
        </div>
        <SkeletonBlock className="w-8 h-8 rounded-full" />
      </div>
      <div className="w-full max-w-[1600px] mx-auto px-6 sm:px-8 lg:px-10 py-8 space-y-6">
        <div className="flex items-center justify-between pb-6 border-b border-white/[0.06]">
          <div className="space-y-2">
            <SkeletonBlock className="h-6 w-48 rounded-full" />
            <SkeletonBlock className="h-3 w-72 rounded-full opacity-70" />
          </div>
          <SkeletonBlock className="h-9 w-56 rounded-full" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-white/[0.07] bg-[#13161c] p-5 space-y-3"
            >
              <SkeletonBlock className="h-3 w-24 rounded-full opacity-70" />
              <SkeletonBlock className="h-7 w-16 rounded-full" />
              <SkeletonBlock className="h-3 w-32 rounded-full opacity-60" />
            </div>
          ))}
        </div>
        <CardGridSkeleton count={3} />
      </div>
    </div>
  );
}
