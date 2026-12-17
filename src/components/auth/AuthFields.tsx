"use client";

import Link from "next/link";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/dashboard/Icon";

export function AuthField({
  id,
  label,
  hint,
  error,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  const helpId = `${id}-help`;
  const message = error ?? hint;

  return (
    <div className="auth-field">
      <label htmlFor={id} className="auth-label">
        {label}
        {optional ? <span className="auth-optional">Optional</span> : null}
      </label>
      {children}
      <p
        id={helpId}
        role={error ? "alert" : undefined}
        className={`auth-help ${error ? "auth-help-error" : ""}`}
      >
        {message || "\u00a0"}
      </p>
    </div>
  );
}

export function AuthInput({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`auth-input ${className}`.trim()} />;
}

export function AuthSelect({
  className = "",
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="auth-select-wrap">
      <select {...props} className={`auth-input auth-select ${className}`.trim()}>
        {children}
      </select>
      <Icon name="chevron" className="auth-select-chevron h-4 w-4" />
    </span>
  );
}

export function PasswordField({
  name,
  label,
  autoComplete,
  minLength,
  placeholder,
  hint,
  error,
  id: inputId,
}: {
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  placeholder?: string;
  hint?: string;
  error?: string;
  id?: string;
}) {
  const generatedId = useId();
  const id = inputId ?? generatedId;
  const [visible, setVisible] = useState(false);

  return (
    <AuthField id={id} label={label} hint={hint} error={error}>
      <div className="auth-input-wrap">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-help`}
          className="auth-input pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          title={visible ? "Hide password" : "Show password"}
          className="auth-password-toggle"
        >
          <Icon name={visible ? "eyeOff" : "eye"} className="h-4 w-4" />
        </button>
      </div>
    </AuthField>
  );
}

export function SubmitButton({
  label,
  pendingLabel,
  icon,
  className = "",
}: {
  label: string;
  pendingLabel: string;
  icon?: "arrowRight" | "check" | "mail" | "shield";
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      data-pending={pending ? "true" : undefined}
      className={`auth-submit ${className}`.trim()}
    >
      {pending ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
      ) : icon ? (
        <Icon name={icon} className="h-4 w-4" />
      ) : null}
      {pending ? pendingLabel : label}
      <span className="sr-only" role="status" aria-live="polite">{pending ? pendingLabel : ""}</span>
    </button>
  );
}

export function AuthTextLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={`auth-link ${className}`.trim()}>
      {children}
    </Link>
  );
}
