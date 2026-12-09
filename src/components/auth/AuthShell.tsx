import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/Brand";
import { QueryToasts } from "@/components/ToastProvider";

export function AuthShell({
  eyebrow,
  title,
  intro,
  children,
  footer,
  wide = false,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <main className="auth-shell min-h-screen bg-[#f7f4ed]" data-auth-layout="centered">
      <QueryToasts />
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="NIFES FUTMinna home">
            <BrandMark size={34} />
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-extrabold tracking-[-0.03em] text-[#111016]">NIFES FUTMinna</span>
              <span className="mt-0.5 block text-[8px] font-extrabold uppercase tracking-[0.2em] text-[#8b8490]">Gidan Kwano · Bosso</span>
            </span>
          </Link>
          <Link href="/" className="text-[11px] font-bold text-[#6c6570] transition hover:text-[#111016]">
            Back to site
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center py-8 sm:py-12">
          <section className={wide ? "w-full max-w-2xl" : "w-full max-w-[26rem]"}>
            <div className="auth-card">
              <div className="mb-6">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#b01360]">{eyebrow}</p>
                <h1 className="mt-2 font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.04em] text-[#111016] sm:text-[2rem]">{title}</h1>
                <p className="mt-2 text-sm leading-6 text-[#5c5661]">{intro}</p>
              </div>
              {children}
              {footer ? <div className="mt-6 border-t border-[#111016]/10 pt-4 text-sm text-[#5c5661]">{footer}</div> : null}
            </div>
            <p className="mt-5 text-center text-[10px] leading-5 text-[#8b8490]">
              One fellowship · two campuses · NIFES FUTMinna
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

export function AuthNotice({
  tone,
  children,
}: {
  tone: "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : tone === "info"
        ? "border-sky-200 bg-sky-50 text-sky-800"
        : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <p role={tone === "error" ? "alert" : "status"} className={`mb-5 rounded-lg border px-3 py-2.5 text-sm leading-6 ${styles}`}>
      {children}
    </p>
  );
}
