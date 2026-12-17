import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/Brand";
import { QueryToasts } from "@/components/ToastProvider";
import { AUTH_PHOTO, type FellowshipPhoto } from "@/content/media";

const CAMPUS_NOTES = ["GK Campus", "Bosso Campus"];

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
      <div className="auth-layout grid h-[100dvh] w-full grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:grid-rows-1">
        <section className="auth-visual relative isolate flex min-h-[10.5rem] flex-col justify-between overflow-hidden p-5 text-white sm:min-h-[13rem] lg:min-h-0 lg:p-10 xl:p-12">
          <Image
            src={image.src}
            alt={image.alt}
            fill
            priority
            quality={88}
            sizes="(min-width: 1024px) 48vw, 100vw"
            className="auth-visual-image object-cover"
          />
          <div className="auth-visual-overlay" aria-hidden />
          <div className="auth-visual-grid" aria-hidden />

          <div className="relative flex items-center justify-between gap-4">
            <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="NIFES FUTMinna home">
              <BrandMark size={42} />
              <span className="min-w-0">
                <span className="block truncate font-display text-lg font-extrabold tracking-[-0.04em] text-white">NIFES FUTMinna</span>
                <span className="mt-1 hidden text-[9px] font-extrabold uppercase tracking-[0.22em] text-white/60 sm:block">Gidan Kwano · Bosso</span>
              </span>
            </Link>
            <Link href="/" className="auth-back-link" aria-label="Back to site">
              <span className="hidden sm:inline">Back to site</span><span className="sm:hidden">Back</span> <span aria-hidden>↗</span>
            </Link>
          </div>

          <div className="relative mt-6 hidden max-w-md sm:block lg:mt-10">
            <p className="auth-kicker">One fellowship · two campuses</p>
            <p className="auth-visual-title mt-3 font-display text-4xl font-extrabold leading-[0.92] tracking-[-0.055em] sm:text-5xl lg:text-[3.5rem]">
              Come as you are.<br />Grow as you go.
            </p>
            <p className="mt-4 hidden max-w-sm text-sm leading-7 text-white/75 lg:block">
              Worship, friendship, study and service at FUT Minna. Your account connects you to the life of the fellowship.
            </p>
            <div className="mt-5 hidden flex-wrap gap-2 lg:flex">
              {CAMPUS_NOTES.map((campus) => (
                <span key={campus} className="auth-campus-chip">{campus}</span>
              ))}
            </div>
          </div>

          <div className="relative mt-5 flex items-end justify-between gap-4">
            <p className="auth-credit">NIFES FUTMinna</p>
            <p className="hidden text-right text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45 lg:block">Students reaching students for Christ</p>
          </div>
        </section>

        <section className="auth-form-panel flex min-h-0 flex-col overflow-hidden">
          <div className="auth-form-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className={`auth-form-wrap ${wide ? "auth-form-wrap-wide" : ""}`}>
              <div className={`auth-form ${wide ? "auth-form-wide" : ""}`}>
                <div className="auth-form-heading">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="auth-eyebrow">{eyebrow}</p>
                    <span className="auth-secure-pill"><span aria-hidden className="auth-secure-dot" />Secure member access</span>
                  </div>
                  <h1 className="auth-title">{title}</h1>
                  <p className="auth-copy">{intro}</p>
                </div>
                {children}
                {footer ? <div className="auth-footer">{footer}</div> : null}
              </div>
              <p className="auth-footnote">
                One fellowship · two campuses · NIFES FUTMinna
              </p>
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
  const label = tone === "error" ? "Attention" : tone === "success" ? "Done" : "Note";

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      data-tone={tone}
      className="auth-notice"
    >
      <span aria-hidden className="auth-notice-mark">{tone === "success" ? "✓" : tone === "error" ? "!" : "i"}</span>
      <div className="min-w-0">
        <p className="auth-notice-label">{label}</p>
        <div className="auth-notice-body">{children}</div>
      </div>
    </div>
  );
}
