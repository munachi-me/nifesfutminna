"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "outline" | "plain";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  ghost: "btn-ghost",
  outline: "btn-outline",
  plain: "",
};

export function PendingButton({
  label,
  pendingLabel,
  variant = "primary",
  className,
  children,
  pendingChildren,
  type = "submit",
  disabled = false,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  label: string;
  pendingLabel?: string;
  variant?: Variant;
  children?: ReactNode;
  pendingChildren?: ReactNode;
}) {
  const { pending } = useFormStatus();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const customClass = className?.trim();
  const hasOwnButtonClass = customClass?.split(/\s+/).some((name) => name.startsWith("btn-")) ?? false;
  const mergedClass = [hasOwnButtonClass ? "" : VARIANT_CLASSES[variant], customClass, pending ? "btn-pending" : ""]
    .filter(Boolean)
    .join(" ");
  const pendingText = pendingLabel ?? "Saving…";

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      data-hydrated={hydrated ? "true" : undefined}
      data-pending={pending ? "true" : undefined}
      className={mergedClass}
    >
      {pending ? (
        <span
          className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current"
          aria-hidden
        />
      ) : null}
      <span className="inline-flex min-w-0 items-center gap-2">
        {pending ? pendingChildren ?? pendingText : children ?? label}
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {pending ? pendingText : ""}
      </span>
    </button>
  );
}
