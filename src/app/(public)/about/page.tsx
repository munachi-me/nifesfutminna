import { PublicHeader, PublicFooter } from "@/components/Brand";

export default function About() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-2xl font-bold">About NIFES FUTMinna</h1>
        <div className="mt-4 text-slate-600">
          <p>
            NIFES (Nigeria Fellowship of Evangelical Students) FUTMinna is the campus fellowship at the Federal
            University of Technology, Minna, with independent operations on the Gidan Kwano (GK) and Bosso campuses.
          </p>
          <p className="mt-3 font-semibold text-slate-800">Note</p>
          <p>
            Doctrinal statements and institutional content are published on this page only after approval by NIFES
            leadership. Leadership should supply the approved text.
          </p>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
