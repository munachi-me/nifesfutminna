import Image from "next/image";
import type { FellowshipPhoto } from "@/content/media";

export function formatPhotoDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function photoDateLabel(value: string | null) {
  return value ? formatPhotoDate(value) : "Date not verified";
}

export function PhotoCredit({ photo, light = false }: { photo: FellowshipPhoto; light?: boolean }) {
  const kind = photo.mediaType === "Photo" ? "Photo" : "Still";
  const label = `${kind}: ${photo.credit} · ${photo.platform} · ${photoDateLabel(photo.publishedAt)}`;

  return (
    <a
      href={photo.sourceUrl}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={`${label}. Open the original source.`}
      className={`block max-w-full text-[10px] font-semibold uppercase leading-4 tracking-[0.14em] transition ${
        light ? "text-white/70 hover:text-white" : "text-[#766f79] hover:text-[#c2186f]"
      }`}
    >
      {label} ↗
    </a>
  );
}

export function PhotoCard({ photo, priority = false }: { photo: FellowshipPhoto; priority?: boolean }) {
  const portrait = photo.height > photo.width;
  return (
    <figure className="group relative overflow-hidden rounded-[1.4rem] bg-[#111016]">
      <div className={`relative overflow-hidden ${portrait ? "aspect-[4/5]" : "aspect-[4/3]"}`}>
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover object-center transition duration-700 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
      </div>
      <figcaption className="absolute inset-x-0 bottom-0 p-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">{photo.category}</p>
        <p className="mt-1 max-w-[18rem] text-sm font-bold leading-5 text-white">{photo.caption}</p>
        <div className="mt-2">
          <PhotoCredit photo={photo} light />
        </div>
      </figcaption>
    </figure>
  );
}
