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
    <main className="auth-page" data-auth-layout="split">
      <QueryToasts />
      <div className="auth-split">
        <section className="auth-visual">
          <Image
            src={image.src}
            alt={image.alt}
            fill
            priority
            quality={88}
            sizes="(min-width: 1024px) 52vw, 100vw"
            className="auth-visual-image"
          />
          <div className="auth-visual-wash" aria-hidden />

          <div className="auth-visual-top">
            <Link href="/" className="auth-brand" aria-label="NIFES FUTMinna home">
              <span className="auth-brand-mark">
                <BrandMark size={30} />
              </span>
              <span>
                <span className="auth-brand-name">NIFES FUTMinna</span>
                <span className="auth-brand-sub">Gidan Kwano · Bosso</span>
              </span>
            </Link>
            <Link href="/" className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4b444f] transition hover:text-[#111016]">
              Back to site ↗
            </Link>
          </div>

          <div className="auth-visual-copy">
            <p className="auth-visual-kicker">One fellowship · two campuses</p>
            <p className="auth-visual-title">Come as you are. Grow as you go.</p>
            <p className="auth-visual-text">
              Worship, friendship, study and service at FUT Minna. Your account connects you to the life of the fellowship.
            </p>
          </div>

          <p className="auth-visual-credit">NIFES FUTMinna · {image.credit}</p>
        </section>

        <section className="auth-form-panel">
          <div className="auth-form-scroll overflow-y-auto">
            <div className="auth-form-inner">
              <section className={`auth-form-width ${wide ? "is-wide" : ""}`}>
                <div className="auth-heading">
                  <p className="auth-eyebrow">{eyebrow}</p>
                  <h1 className="auth-title">{title}</h1>
                  <p className="auth-intro">{intro}</p>
                </div>
                <div className="auth-card">{children}</div>
                {footer ? <div className="auth-footer">{footer}</div> : null}
                <p className="mt-6 text-center text-[10px] leading-5 text-[#8b8490]">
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
    <p role={tone === "error" ? "alert" : "status"} className={`mb-5 rounded-lg border px-3 py-2.5 text-[12px] leading-5 ${styles}`}>
      {children}
    </p>
  );
}
