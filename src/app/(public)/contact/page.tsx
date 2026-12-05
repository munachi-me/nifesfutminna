import { PublicHeader, PublicFooter } from "@/components/Brand";

export default function Contact() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-2xl font-bold">Contact &amp; support</h1>
        <p className="mt-3 text-slate-600">
          For verification questions, login problems, or general inquiries, contact your campus leadership through
          fellowship channels. This page will carry the official contact addresses once approved by leadership.
        </p>
      </main>
      <PublicFooter />
    </>
  );
}
