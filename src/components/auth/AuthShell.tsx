import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/Brand";
import { QueryToasts } from "@/components/ToastProvider";
import { AUTH_PHOTO, type FellowshipPhoto } from "@/content/media";

export function AuthShell({
  eyebrow,
  title,
  intro,
  children,
  footer,
  wide = false,
  photo = AUTH_PHOTO,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  photo?: FellowshipPhoto;
}) {
  const image = photo?.src ? photo : AUTH_PHOTO;

  return (
    <main className="auth-page fixed inset-0 overflow-hidden" data-auth-layout="split">
      <QueryToasts />
      <div className="grid h-[100dvh] w-full grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[1.02fr_0.98fr] lg:grid-rows-1">
        <section className="relative isolate flex min-h-[10.5rem] flex-col justify-between overflow-hidden bg-[#111016] p-5 text-white sm:min-h-[13rem] lg:min-h-0 lg:p-10">
          <Image
            src={image.src}
            alt={image.alt}
            fill
            priority
            quality={88}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover object-[center_38%] opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/35 to-black/90" aria-hidden />

          <div className="relative flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-3" aria-label="NIFES FUTMinna home">
              <BrandMark size={42} />
              <span>
                <span className="block font-display text-lg font-extrabold tracking-[-0.04em] text-white">NIFES FUTMinna</span>
                <span className="mt-1 block text-[9px] font-extrabold uppercase tracking-[0.22em] text-white/60">GK · BOSSO</span>
              </span>
            </Link>
            <Link href="/" className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/70 transition hover:text-white">
              Back to site ↗
            </Link>
          </div>

          <div className="relative mt-6 hidden max-w-md sm:block lg:mt-8">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">One fellowship · two campuses</p>
            <p className="mt-3 font-display text-3xl font-extrabold leading-[0.95] tracking-[-0.05em] sm:text-4xl lg:text-5xl">
              Come as you are. Grow as you go.
            </p>
            <p className="mt-4 hidden max-w-sm text-sm leading-7 text-white/75 lg:block">
              Worship, friendship, study and service at FUT Minna. Your account connects you to the life of the fellowship.
            </p>
          </div>

          <p className="relative mt-5 text-[9px] font-extrabold uppercase tracking-[0.22em] text-white/50">
            NIFES FUTMinna · {image.credit}
          </p>
        </section>

        <section className="auth-form-panel flex min-h-0 flex-col overflow-hidden px-4 pb-4 pt-5 sm:px-8 lg:px-12 lg:py-10">
          <div className="auth-form-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="flex min-h-full items-center justify-center py-1 sm:py-3">
              <section className={wide ? "w-full max-w-2xl" : "w-full max-w-[26rem]"}>
                {/* The form is part of the page surface: no card border, shadow
                    or panel background. */}
                <div className="auth-form">
                  <div className="mb-5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#b01360]">{eyebrow}</p>
                    <h1 className="mt-2 font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.04em] text-[#111016] sm:text-[1.9rem]">{title}</h1>
                    <p className="auth-copy mt-1.5 text-sm leading-6 text-[#5c5661]">{intro}</p>
                  </div>
                  {children}
                  {footer ? <div className="auth-footer mt-6 border-t border-[#111016]/10 pt-4 text-sm text-[#5c5661]">{footer}</div> : null}
                </div>
                <p className="mt-4 pb-1 text-center text-[10px] leading-5 text-[#8b8490]">
                  One fellowship · two campuses · NIFES FUTMinna
                </p>
              </section>
            </div>
          </div>
        </section>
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
