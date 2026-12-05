import Image from "next/image";

export function BrandMark({ size = 40 }: { size?: number }) {
  return <Image src="/nifes-logo.png" alt="NIFES logo" width={size} height={size} priority />;
}

export function PublicHeader() {
  return (
    <header className="border-b border-slate-200">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="/" className="flex items-center gap-3 font-semibold">
          <BrandMark size={36} />
          <span>NIFES FUTMinna</span>
        </a>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-4 text-sm">
          <a href="/about" className="hover:underline">About</a>
          <a href="/campuses" className="hover:underline">Campuses</a>
          <a href="/programs" className="hover:underline">Programs</a>
          <a href="/announcements" className="hover:underline">Announcements</a>
          <a href="/services" className="hover:underline">Services</a>
          <a href="/contact" className="hover:underline">Contact</a>
          <a href="/login" className="rounded-md bg-[var(--nifes-blue)] px-3 py-1.5 font-medium text-white">Member login</a>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-slate-600">
        <p>NIFES FUTMinna — Fellowship of Christian Students, Federal University of Technology, Minna.</p>
        <p className="flex gap-4">
          <a href="/privacy" className="hover:underline">Privacy</a>
          <a href="/terms" className="hover:underline">Terms</a>
          <a href="/contact" className="hover:underline">Contact</a>
          <a href="/login" className="hover:underline">Member portal</a>
        </p>
      </div>
    </footer>
  );
}
