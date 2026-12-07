"use client";

import { useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/dashboard/Icon";

export function PasswordField({
  name,
  label,
  autoComplete,
  minLength,
  placeholder,
  hint,
  id: inputId,
}: {
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  placeholder?: string;
  hint?: string;
  id?: string;
}) {
  const generatedId = useId();
  const id = inputId ?? generatedId;
  const hintId = `${id}-hint`;
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="auth-label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-describedby={hint ? hintId : undefined}
          className="auth-input pr-11"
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
      {hint ? (
        <p id={hintId} className="mt-1.5 text-[11px] leading-5 text-[#6c6570]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} aria-busy={pending || undefined} data-pending={pending ? "true" : undefined} className="auth-submit">
      {pending ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
      ) : null}
      {pending ? pendingLabel : label}
      <span className="sr-only" role="status" aria-live="polite">{pending ? pendingLabel : ""}</span>
    </button>
  );
}
