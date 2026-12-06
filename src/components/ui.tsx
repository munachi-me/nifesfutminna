import type { ReactNode } from "react";
import Image from "next/image";

export function Card({
  title,
  description,
  children,
  className = "",
  action,
  id,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={`surface-card rounded-2xl p-5 sm:p-6 ${className}`}>
      {title || action ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? <h2 className="text-[15px] font-semibold tracking-tight text-[var(--app-text)]">{title}</h2> : null}
            {description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--app-text-muted)]">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function CardInteractive({
  title,
  description,
  children,
  className = "",
  action,
  id,
  href,
  onClick,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
  id?: string;
  href?: string;
  onClick?: () => void;
}) {
  const baseClass = `surface-card card-interactive rounded-2xl p-5 sm:p-6 ${className}`;

  if (href) {
    return (
      <a id={id} href={href} className={baseClass}>
        {title || action ? (
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              {title ? <h2 className="text-[15px] font-semibold tracking-tight text-[var(--app-text)]">{title}</h2> : null}
              {description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--app-text-muted)]">{description}</p> : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>
        ) : null}
        {children}
      </a>
    );
  }

  if (onClick) {
    return (
      <button id={id} type="button" onClick={onClick} className={baseClass}>
        {title || action ? (
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              {title ? <h2 className="text-[15px] font-semibold tracking-tight text-[var(--app-text)]">{title}</h2> : null}
              {description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--app-text-muted)]">{description}</p> : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>
        ) : null}
        {children}
      </button>
    );
  }

  return (
    <div id={id} className={baseClass}>
      {title || action ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? <h2 className="text-[15px] font-semibold tracking-tight text-[var(--app-text)]">{title}</h2> : null}
            {description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--app-text-muted)]">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--app-accent-text)]">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-[28px]">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--app-text-muted)]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="surface-card relative overflow-hidden rounded-2xl px-4 py-4">
      <span className="absolute inset-x-0 top-0 h-0.5 bg-[var(--app-brand-solid)]/70" aria-hidden />
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--app-text)]">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-[var(--app-text-muted)]">{hint}</p> : null}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PUBLISHED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  SUBMITTED: "bg-amber-50 text-amber-700 ring-amber-200",
  UNDER_REVIEW: "bg-amber-50 text-amber-700 ring-amber-200",
  DRAFT: "bg-slate-100 text-slate-600 ring-slate-200",
  WITHDRAWN: "bg-slate-100 text-slate-600 ring-slate-200",
  ARCHIVED: "bg-slate-100 text-slate-600 ring-slate-200",
  CLOSED: "bg-slate-100 text-slate-600 ring-slate-200",
  EXPIRED: "bg-slate-100 text-slate-600 ring-slate-200",
  CANCELLED: "bg-red-50 text-red-700 ring-red-200",
  REJECTED: "bg-red-50 text-red-700 ring-red-200",
  SUSPENDED: "bg-red-50 text-red-700 ring-red-200",
  DEACTIVATED: "bg-slate-100 text-slate-500 ring-slate-200",
  GRADUATED: "bg-slate-100 text-slate-700 ring-slate-200",
  SCHEDULED: "bg-sky-50 text-sky-700 ring-sky-200",
  ONGOING: "bg-sky-50 text-sky-700 ring-sky-200",
  OPEN: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset ${
        STATUS_STYLES[normalized] ?? "bg-slate-100 text-slate-700 ring-slate-200"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {normalized.replaceAll("_", " ").toLowerCase()}
    </span>
  );
}

export function EmptyState({
  message,
  title,
  action,
  icon,
}: {
  message: string;
  title?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--app-border-strong)] bg-[var(--app-surface-muted)] px-4 py-6 text-sm text-[var(--app-text-muted)]">
      {icon ? <div className="mb-3 flex justify-center text-[var(--app-text-subtle)]">{icon}</div> : null}
      {title ? <p className="font-semibold text-[var(--app-text-secondary)]">{title}</p> : null}
      <p className={title ? "mt-1 leading-6" : "leading-6"}>{message}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
  className = "",
}: {
  tone?: "success" | "error" | "info" | "warning";
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-red-200 bg-red-50 text-red-700",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    info: "border-sky-200 bg-sky-50 text-sky-800",
  } as const;

  const icons = {
    success: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
      </svg>
    ),
    error: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10 7.293 11.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
      </svg>
    ),
    warning: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
      </svg>
    ),
    info: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
      </svg>
    ),
  };

  return (
    <p role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-6 ${styles[tone]} ${className}`}>
      {icons[tone]}
      <span className="flex-1">{children}</span>
    </p>
  );
}

export function LoadingSkeleton({ className = "", variant = "text" }: { className?: string; variant?: "text" | "card" | "avatar" | "circle" }) {
  const variants = {
    text: "h-4 w-full",
    card: "h-32 w-full rounded-xl",
    avatar: "h-10 w-10 rounded-full",
    circle: "h-12 w-12 rounded-full",
  };

  return (
    <div className={`loading-skeleton ${variants[variant]} ${className}`} aria-hidden="true" />
  );
}

export function LoadingCard({ className = "", lines = 3 }: { className?: string; lines?: number }) {
  return (
    <div className={`surface-card rounded-2xl p-5 sm:p-6 ${className}`} aria-busy="true">
      <div className="space-y-3">
        <LoadingSkeleton variant="text" className="w-1/3" />
        {Array.from({ length: lines }, (_, i) => (
          <LoadingSkeleton key={i} variant="text" className={i === lines - 1 ? "w-2/3" : "w-full"} />
        ))}
      </div>
    </div>
  );
}

export function Avatar({
  src,
  alt,
  name,
  size = 36,
  className = "",
}: {
  src?: string;
  alt?: string;
  name?: string;
  size?: number;
  className?: string;
}) {
  if (src) {
    return (
      <Image
        src={src}
        alt={alt || ""}
        width={size}
        height={size}
        unoptimized
        className={`shrink-0 rounded-full object-cover ring-2 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-[var(--app-brand-soft)] text-[11px] font-bold text-[var(--app-brand-text)] ring-1 ${className}`}
      style={{ width: size, height: size }}
    >
      {name
        ? name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("")
        : "?"}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  loading = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "outline" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}) {
  const baseStyles = "inline-flex items-center justify-center font-semibold transition rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]";

  const variants = {
    primary: "btn-primary",
    secondary: "btn-secondary",
    ghost: "btn-ghost",
    outline: "btn-outline",
    danger: "btn-primary bg-red-600 hover:bg-red-700 focus-visible:outline-red-600",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <>
          <svg className="animate-spin -ml-1 mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden>
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Loading...
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function Input({
  label,
  error,
  hint,
  className = "",
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
  id?: string;
}) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="label-base">{label}</label>}
      <input
        id={inputId}
        className={`input-base ${error ? "input-error" : ""} ${className}`}
        aria-invalid={error ? "true" : "false"}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...props}
      />
      {error && <p id={`${inputId}-error`} className="mt-1.5 text-sm text-red-600" role="alert">{error}</p>}
      {hint && !error && <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-[var(--app-text-muted)]">{hint}</p>}
    </div>
  );
}

export function Textarea({
  label,
  error,
  hint,
  className = "",
  id,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
  hint?: string;
  id?: string;
}) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="label-base">{label}</label>}
      <textarea
        id={inputId}
        className={`input-base min-h-[100px] resize-y ${error ? "input-error" : ""} ${className}`}
        aria-invalid={error ? "true" : "false"}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...props}
      />
      {error && <p id={`${inputId}-error`} className="mt-1.5 text-sm text-red-600" role="alert">{error}</p>}
      {hint && !error && <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-[var(--app-text-muted)]">{hint}</p>}
    </div>
  );
}

export function Select({
  label,
  error,
  hint,
  options,
  className = "",
  id,
  placeholder,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  error?: string;
  hint?: string;
  options: { value: string; label: string }[];
  id?: string;
  placeholder?: string;
}) {
  const selectId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="w-full">
      {label && <label htmlFor={selectId} className="label-base">{label}</label>}
      <select
        id={selectId}
        className={`input-base ${error ? "input-error" : ""} ${className}`}
        aria-invalid={error ? "true" : "false"}
        aria-describedby={error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined}
        {...props}
      >
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p id={`${selectId}-error`} className="mt-1.5 text-sm text-red-600" role="alert">{error}</p>}
      {hint && !error && <p id={`${selectId}-hint`} className="mt-1.5 text-sm text-[var(--app-text-muted)]">{hint}</p>}
    </div>
  );
}

export function Checkbox({
  label,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  id?: string;
}) {
  const checkboxId = id || label.toLowerCase().replace(/\s+/g, "-");

  return (
    <label className="flex items-start gap-3 cursor-pointer" htmlFor={checkboxId}>
      <input
        type="checkbox"
        id={checkboxId}
        className="mt-1 h-4 w-4 rounded border-[var(--app-border-strong)] text-[var(--app-brand-solid)] focus-visible:outline-2 focus-visible:outline-[var(--app-brand-solid)] focus-visible:outline-offset-2 transition"
        {...props}
      />
      <span className="text-sm leading-5 text-[var(--app-text-secondary)]">{label}</span>
    </label>
  );
}

export function RadioGroup({
  label,
  options,
  className = "",
  id,
  ...props
}: {
  label: string;
  options: { value: string; label: string }[];
  className?: string;
  id?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const groupId = id || label.toLowerCase().replace(/\s+/g, "-");

  return (
    <fieldset className={className}>
      <legend className="label-base">{label}</legend>
      <div className="space-y-2" role="radiogroup" aria-labelledby={groupId}>
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-3 cursor-pointer">
            <input
              type="radio"
              name={groupId}
              value={option.value}
              id={`${groupId}-${option.value}`}
              className="h-4 w-4 rounded border-[var(--app-border-strong)] text-[var(--app-brand-solid)] focus-visible:outline-2 focus-visible:outline-[var(--app-brand-solid)] focus-visible:outline-offset-2 transition"
              {...props}
            />
            <span className="text-sm leading-5 text-[var(--app-text-secondary)]">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Divider({ className = "" }: { className?: string }) {
  return <hr className={`divider ${className}`} aria-hidden="true" />;
}

export function Section({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return <section id={id} className={`space-y-6 ${className}`}>{children}</section>;
}

export function Container({
  children,
  className = "",
  size = "xl",
}: {
  children: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "full";
}) {
  const sizes = {
    sm: "max-w-3xl",
    md: "max-w-5xl",
    lg: "max-w-6xl",
    xl: "max-w-7xl",
    "2xl": "max-w-[90rem]",
    full: "max-w-full",
  };

  return (
    <div className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${sizes[size]} ${className}`}>
      {children}
    </div>
  );
}

export function Grid({
  children,
  className = "",
  cols = 1,
  gap = 6,
}: {
  children: ReactNode;
  className?: string;
  cols?: 1 | 2 | 3 | 4 | { base: number; sm: number; lg: number; xl: number };
  gap?: number;
}) {
  let gridCols = "grid-cols-1";
  if (typeof cols === "number") {
    gridCols = `grid-cols-${cols}`;
  } else {
    gridCols = `grid-cols-${cols.base} sm:grid-cols-${cols.sm} lg:grid-cols-${cols.lg} xl:grid-cols-${cols.xl}`;
  }

  return (
    <div className={`grid gap-${gap} ${gridCols} ${className}`}>
      {children}
    </div>
  );
}

export function Flex({
  children,
  className = "",
  direction = "row",
  align = "center",
  justify = "start",
  gap = 4,
  wrap = false,
}: {
  children: ReactNode;
  className?: string;
  direction?: "row" | "col" | "row-reverse" | "col-reverse";
  align?: "start" | "center" | "end" | "stretch" | "baseline";
  justify?: "start" | "center" | "end" | "between" | "around" | "evenly";
  gap?: number;
  wrap?: boolean;
}) {
  return (
    <div
      className={`flex ${direction === "col" ? "flex-col" : direction === "row-reverse" ? "flex-row-reverse" : direction === "col-reverse" ? "flex-col-reverse" : ""} items-${align} justify-${justify} gap-${gap} ${wrap ? "flex-wrap" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "default",
  className = "",
}: {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "error" | "info" | "brand";
  className?: string;
}) {
  const variants = {
    default: "bg-[var(--app-surface-muted)] text-[var(--app-text-secondary)] border border-[var(--app-border)]",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    error: "bg-red-50 text-red-700 border-red-200",
    info: "bg-sky-50 text-sky-700 border-sky-200",
    brand: "bg-[var(--app-brand-soft)] text-[var(--app-brand-text)] border-[var(--app-brand-solid)]/20",
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset border ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}

export function Tooltip({
  children,
  content,
  position = "top",
}: {
  children: ReactNode;
  content: ReactNode;
  position?: "top" | "bottom" | "left" | "right";
}) {
  const positions = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  return (
    <div className="relative inline-block" tabIndex={0}>
      {children}
      <div
        className={`absolute ${positions[position]} z-50 px-2 py-1.5 text-xs font-medium text-white bg-[var(--app-text)] rounded-lg shadow-lg opacity-0 invisible transition-all duration-200 whitespace-nowrap pointer-events-none`}
        role="tooltip"
      >
        {content}
        <div className="absolute w-0 h-0 border-4 border-transparent" />
      </div>
    </div>
  );
}

export { Dropdown } from "./ui/Dropdown";