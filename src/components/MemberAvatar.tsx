import { ProfileImage } from "@/components/media/ProfileImage";

const SIZE_CLASSES = {
  xs: "h-8 w-8 rounded-md text-[10px]",
  sm: "h-12 w-12 rounded-xl text-sm",
  md: "h-20 w-20 rounded-2xl text-lg",
  lg: "h-24 w-24 rounded-2xl text-xl",
  xl: "h-32 w-32 rounded-3xl text-2xl",
} as const;

export function MemberAvatar({
  name,
  src,
  size = "lg",
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof SIZE_CLASSES;
}) {
  return (
    <span className={`relative block shrink-0 overflow-hidden ring-1 ring-[var(--app-border)] ${SIZE_CLASSES[size]}`}>
      <ProfileImage name={name} src={src} fit="cover" position="center 24%" sizes="128px" />
    </span>
  );
}
