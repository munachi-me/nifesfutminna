import { safeRichText } from "@/lib/content/rich-text";

export function RichText({ value, className }: { value: string; className?: string }) {
  return (
    <div
      className={className ?? "rich-text text-sm leading-7 text-[var(--app-text-secondary)]"}
      dangerouslySetInnerHTML={{ __html: safeRichText(value) }}
    />
  );
}
