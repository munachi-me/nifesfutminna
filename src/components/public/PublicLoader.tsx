import Image from "next/image";

export function PublicLoader({
  label = "Loading",
  tone = "light",
  className = "",
}: {
  label?: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <span
      className={`public-loader ${tone === "dark" ? "public-loader--dark" : ""} ${className}`}
      role="status"
      aria-live="polite"
      data-public-loader
    >
      <span className="public-loader-orbit" aria-hidden="true">
        <span className="public-loader-dot" />
      </span>
      <span className="public-loader-mark">
        <Image src="/nifes-logo.png" alt="" width={30} height={30} className="h-[30px] w-[30px] object-contain" />
      </span>
      <span className="sr-only">{label}…</span>
    </span>
  );
}
