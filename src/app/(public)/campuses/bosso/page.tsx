import { PublicHeader, PublicFooter } from "@/components/Brand";

export default function CampusPage() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-2xl font-bold capitalize">bosso campus</h1>
        <p className="mt-3 text-slate-600">
          Public information for the bosso campus fellowship. Restricted member information requires a verified
          account on the member portal.
        </p>
      </main>
      <PublicFooter />
    </>
  );
}
