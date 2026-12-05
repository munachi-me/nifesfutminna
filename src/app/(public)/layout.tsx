import { PublicFooter, PublicHeader } from "@/components/Brand";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-10">{children}</main>
      <PublicFooter />
    </>
  );
}
