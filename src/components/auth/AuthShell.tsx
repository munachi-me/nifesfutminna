import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/Brand";
import { PhotoCredit } from "@/components/public/FellowshipMedia";
import { AUTH_PHOTO, type FellowshipPhoto } from "@/content/media";
import { QueryToasts } from "@/components/ToastProvider";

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
    <main className="min-h-screen bg-[#f3efe6] lg:grid lg:grid-cols-[1.02fr_0.98fr]">
      <QueryToasts />
      <section className="relative isolate flex min-h-[11rem] flex-col justify-center overflow-hidden bg-[#111016] p-6 text-white sm:min-h-[13rem] lg:min-h-screen lg:justify-between lg:p-10">
        <Image
          src={image.src}
          alt=""
          fill
          priority
          quality={88}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover object-[center_38%] opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/35 to-black/90" />

        <div className="relative flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="NIFES FUTMinna home">
            <BrandMark size={42} />
            <span>
              <span className="block font-display text-lg font-extrabold tracking-[-0.04em] text-white">NIFES FUTMinna</span>
              <span className="mt-1 block text-[9px] font-extrabold uppercase tracking-[0.22em] text-white/60">Gidan Kwano · Bosso</span>
            </span>
          </Link>
          <Link href="/" className="hidden text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/70 transition hover:text-white sm:inline-flex">
            Back to site ↗
          </Link>
        </div>

        <div className="relative mt-8 hidden max-w-md lg:block">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">A fellowship for the whole student</p>
          <p className="mt-4 font-display text-4xl font-extrabold leading-[0.95] tracking-[-0.05em] sm:text-5xl">
            Come as you are. Grow as you go.
          </p>
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/75">
            Worship, friendship, study and service at FUT Minna. Your account connects you to the life of the fellowship.
          </p>
          <div className="mt-6">
            <PhotoCredit photo={image} light />
          </div>
        </div>

        <div className="relative mt-6 flex items-end justify-between gap-4 lg:mt-0">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-white/50">One fellowship · two campuses</p>
        </div>
      </section>

      <section className="flex items-start justify-center px-5 py-10 sm:px-8 lg:items-center lg:px-12 lg:py-16">
        <div className={wide ? "w-full max-w-2xl" : "w-full max-w-md"}>
          <div className="mb-8">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#b01360]">{eyebrow}</p>
            <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.05em] text-[#111016] sm:text-5xl">{title}</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#5c5661]">{intro}</p>
          </div>
          {children}
          {footer ? <div className="mt-6 border-t border-[#111016]/15 pt-5 text-sm text-[#5c5661]">{footer}</div> : null}
        </div>
      </section>
    </main>
  );
}

export function AuthNotice({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: ReactNode;
}) {
  const styles =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <p role={tone === "error" ? "alert" : "status"} className={`mb-5 rounded-xl border p-3 text-sm leading-6 ${styles}`}>
      {children}
    </p>
  );
}
