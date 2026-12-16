import { WorkspacePageSkeleton } from "@/components/system/RouteSkeletons";

export default function DcgLoading() {
  return (
    <div className="space-y-3">
      <p role="status" className="text-xs font-medium text-[var(--app-text-muted)]">
        Loading your DCG workspace…
      </p>
      <WorkspacePageSkeleton />
    </div>
  );
}
