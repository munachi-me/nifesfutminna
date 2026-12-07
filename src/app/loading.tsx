import { WorkspacePageSkeleton } from "@/components/system/RouteSkeletons";

export default function RootLoading() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-5 lg:px-7">
      <WorkspacePageSkeleton />
    </div>
  );
}
