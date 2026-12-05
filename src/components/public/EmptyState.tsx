import type { ReactNode } from "react";

export function EmptyState({
  title,
  message,
  action,
  compact = false,
}: {
  title: string;
  message: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`${compact ? "mt-6" : "mt-8"} rounded-[1.5rem] border border-dashed border-[#111016]/20 bg-[#faf7f0] px-6 py-10 text-center sm:px-10`}
    >
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#111016]/15 bg-white text-[#c2186f]" aria-hidden>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M12 3v18M3 12h18" strokeLinecap="round" opacity=".35" />
          <path d="m7.5 16.5 9-9M16.5 16.5l-9-9" strokeLinecap="round" opacity=".18" />
          <circle cx="12" cy="12" r="3.1" />
        </svg>
      </span>
      <p className="mt-4 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#111016]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5c5661]">{message}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
