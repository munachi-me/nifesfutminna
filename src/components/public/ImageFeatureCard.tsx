import Image from "next/image";
import type { UnitPhoto } from "@/content/media";
import { CrossPattern } from "./CrossPattern";

export function ImageFeatureCard({
  index,
  title,
  body,
  eyebrow,
  photo,
  className = "",
  imageClassName = "aspect-[4/3]",
  imagePosition = "center",
  priority = false,
}: {
  index: number;
  title: string;
  body: string;
  eyebrow?: string;
  photo?: UnitPhoto;
  className?: string;
  imageClassName?: string;
  imagePosition?: string;
  priority?: boolean;
}) {
  const number = String(index).padStart(2, "0");

  return (
    <article className={`group flex min-w-0 flex-col overflow-hidden rounded-[1.35rem] border border-[#111016]/12 bg-[#fbf7ef] shadow-[0_1px_0_rgba(17,16,22,0.04)] ${className}`}>
      {photo ? (
        <div className={`relative ${imageClassName} overflow-hidden bg-[#111016]`}>
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            priority={priority}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            style={{ objectPosition: imagePosition }}
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
          <span className="absolute left-4 top-4 rounded-full bg-white/90 px-2.5 py-1 text-[9px] font-extrabold tracking-[0.16em] text-[#111016]">
            {number}
          </span>
        </div>
      ) : (
        <div className={`relative ${imageClassName} overflow-hidden bg-[#111016] text-[#ff9bce]`}>
          <CrossPattern className="absolute -right-12 -top-12 h-64 w-64 opacity-25" />
          <div className="relative flex h-full flex-col justify-between p-5 sm:p-6">
            <span className="text-[9px] font-extrabold tracking-[0.18em] text-white/55">{number}</span>
            <p className="max-w-[14rem] font-display text-2xl font-extrabold leading-[0.95] tracking-[-0.04em] sm:text-3xl">
              {eyebrow ?? "Faith and learning"}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {eyebrow && photo ? <p className="eyebrow text-[10px]">{eyebrow}</p> : null}
        <h3 className={`font-display text-xl font-extrabold leading-tight tracking-[-0.035em] text-[#111016] ${eyebrow && photo ? "mt-2" : ""}`}>
          {title}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[#5c5661]">{body}</p>
      </div>
    </article>
  );
}
