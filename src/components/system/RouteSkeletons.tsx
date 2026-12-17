import { LoadingSkeleton } from "@/components/ui";

function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="app-route-skeleton-row">
          <LoadingSkeleton variant="avatar" className="h-8 w-8" />
          <div className="min-w-0 flex-1 space-y-2">
            <LoadingSkeleton className="h-3 w-2/5" />
            <LoadingSkeleton className="h-3 w-3/5" />
          </div>
          <LoadingSkeleton className="h-7 w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function WorkspacePageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="app-route-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading page…</span>
      <div className="app-route-skeleton-header">
        <div className="min-w-0 flex-1 space-y-3">
          <LoadingSkeleton className="h-2.5 w-24" />
          <LoadingSkeleton className="h-7 w-64 max-w-full" />
          <LoadingSkeleton className="h-3.5 w-full max-w-xl" />
        </div>
        <LoadingSkeleton className="h-9 w-28" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="app-route-skeleton-card space-y-3">
            <LoadingSkeleton className="h-2.5 w-20" />
            <LoadingSkeleton className="h-6 w-16" />
            <LoadingSkeleton className="h-2.5 w-28" />
          </div>
        ))}
      </div>
      <div className="app-route-skeleton-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <LoadingSkeleton className="h-4 w-40" />
            <LoadingSkeleton className="h-3 w-64 max-w-full" />
          </div>
          <LoadingSkeleton className="h-8 w-24" />
        </div>
        <SkeletonRows rows={rows} />
      </div>
    </div>
  );
}

export function PublicPageSkeleton() {
  return (
    <div className="app-route-skeleton-public" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading page…</span>
      <div className="space-y-5">
        <LoadingSkeleton className="h-3 w-28" />
        <LoadingSkeleton className="h-12 w-full max-w-3xl sm:h-16" />
        <LoadingSkeleton className="h-12 w-4/5 max-w-2xl sm:h-16" />
        <LoadingSkeleton className="h-4 w-full max-w-xl" />
        <div className="flex flex-wrap gap-3 pt-2">
          <LoadingSkeleton className="h-12 w-40 rounded-full" />
          <LoadingSkeleton className="h-12 w-36 rounded-full" />
        </div>
      </div>
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="space-y-3 rounded-2xl border border-[#ded4c4] bg-white p-5">
            <LoadingSkeleton className="h-4 w-24" />
            <LoadingSkeleton className="h-6 w-4/5" />
            <LoadingSkeleton className="h-3 w-full" />
            <LoadingSkeleton className="h-3 w-5/6" />
            <LoadingSkeleton className="h-40 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuthPageSkeleton() {
  return (
    <div className="auth-page fixed inset-0 overflow-hidden" data-auth-layout="split" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading form…</span>
      <div className="grid h-[100dvh] w-full grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:grid-rows-1">
        <div className="auth-visual flex min-h-[10.5rem] flex-col justify-between p-5 sm:min-h-[13rem] lg:min-h-0 lg:p-10">
          <div className="flex items-center gap-3">
            <LoadingSkeleton className="h-10 w-10 rounded-full bg-white/20" />
            <div className="space-y-2">
              <LoadingSkeleton className="h-3 w-32 bg-white/20" />
              <LoadingSkeleton className="h-2 w-24 bg-white/10" />
            </div>
          </div>
          <div className="hidden space-y-3 sm:block">
            <LoadingSkeleton className="h-2.5 w-28 bg-white/15" />
            <LoadingSkeleton className="h-10 w-64 max-w-full bg-white/20" />
            <LoadingSkeleton className="h-10 w-52 max-w-full bg-white/20" />
          </div>
          <LoadingSkeleton className="h-2 w-32 bg-white/10" />
        </div>
        <div className="auth-form-panel flex min-h-0 items-center justify-center overflow-hidden px-4 py-6 sm:px-8 lg:px-12">
          <div className="w-full max-w-[26rem] space-y-5">
            <div className="space-y-2">
              <LoadingSkeleton className="h-2.5 w-24" />
              <LoadingSkeleton className="h-8 w-56 max-w-full" />
              <LoadingSkeleton className="h-3 w-full" />
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <LoadingSkeleton className="h-2.5 w-24" />
                <LoadingSkeleton className="h-11 w-full rounded-xl" />
              </div>
              <div className="space-y-2">
                <LoadingSkeleton className="h-2.5 w-28" />
                <LoadingSkeleton className="h-11 w-full rounded-xl" />
              </div>
              <LoadingSkeleton className="h-12 w-full rounded-xl" />
            </div>
            <LoadingSkeleton className="h-3 w-2/3" />
          </div>
        </div>
      </div>
    </div>
  );
}
