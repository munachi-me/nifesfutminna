import { PublicHeader, PublicFooter } from "@/components/Brand";
import { EmptyState } from "@/components/ui";

export default function PublicAnnouncements() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-12">
        <h1 className="text-2xl font-bold">Public announcements</h1>
        <div className="mt-6">
          <EmptyState message="No public announcements are currently published." />
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
