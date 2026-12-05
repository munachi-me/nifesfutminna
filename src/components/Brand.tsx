import Image from "next/image";
import Link from "next/link";

export function BrandMark({ size = 40 }: { size?: number }) {
  return <Image src="/nifes-logo.png" alt="NIFES logo" width={size} height={size} priority />;
}

export function PublicHeader() {
  return (
    <header className="border-b border-slate-200">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-3 font-semibold">
          <BrandMark size={36} />
          <span>NIFES FUTMinna</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-4 text-sm">
          <Link href="/about" className="hover:underline">About</Link>
          <Link href="/campuses" className="hover:underline">Campuses</Link>
          <Link href="/programs" className="hover:underline">Programs</Link>
          <Link href="/announcements" className="hover:underline">Announcements</Link>
          <Link href="/services" className="hover:underline">Services</Link>
          <Link href="/contact" className="hover:underline">Contact</Link>
          <Link href="/login" className="rounded-md bg-[var(--nifes-blue)] px-3 py-1.5 font-medium text-white">Member login</Link>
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
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <Link href="/terms" className="hover:underline">Terms</Link>
          <Link href="/contact" className="hover:underline">Contact</Link>
          <Link href="/login" className="hover:underline">Member portal</Link>
        </p>
      </div>
    </footer>
  );
}
