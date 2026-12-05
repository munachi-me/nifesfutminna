export function CrossPattern({ className = "" }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 240 240" fill="none">
      <defs>
        <pattern id="cross-grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M22 10h4v8h8v4h-8v8h-4v-8h-8v-4h8z" fill="currentColor" opacity=".55" />
          <circle cx="24" cy="24" r="1.2" fill="currentColor" opacity=".35" />
        </pattern>
      </defs>
      <rect width="240" height="240" fill="url(#cross-grid)" />
    </svg>
  );
}
