import Image from "next/image";

const SIZE_CLASSES = {
  xs: "h-8 w-8 rounded-md text-[10px]",
  sm: "h-12 w-12 rounded-xl text-sm",
  md: "h-20 w-20 rounded-2xl text-lg",
  lg: "h-24 w-24 rounded-2xl text-xl",
  xl: "h-32 w-32 rounded-3xl text-2xl",
} as const;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function MemberAvatar({
  name,
  src,
  size = "lg",
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof SIZE_CLASSES;
}) {
  const className = `${SIZE_CLASSES[size]} shrink-0 object-cover ring-1 ring-[var(--app-border)]`;
  if (src) {
    return <Image src={src} alt={`${name} portrait`} width={128} height={128} unoptimized className={className} />;
  }
  return (
    <div className={`${SIZE_CLASSES[size]} grid shrink-0 place-items-center bg-[var(--app-brand-soft)] font-display font-extrabold text-[var(--app-brand-text)]`}>
      {initials(name)}
    </div>
  );
}
