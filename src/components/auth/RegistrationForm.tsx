"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AuthField, AuthInput, PasswordField, SubmitButton } from "@/components/auth/AuthFields";
import { Icon } from "@/components/dashboard/Icon";
import { USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from "@/modules/registration/username";

const STEPS = [
  { title: "Account", hint: "Choose how you sign in." },
  { title: "Security", hint: "Protect your account and finish." },
] as const;

function read(form: HTMLFormElement, key: string): string {
  return String(new FormData(form).get(key) ?? "").trim();
}

export function RegistrationForm({ action }: { action: (formData: FormData) => void | Promise<void> }) {
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({ name: "", email: "", username: "" });

  useEffect(() => {
    if (step === 2) headingRef.current?.focus();
  }, [step]);

  function continueToSecurity() {
    const form = formRef.current;
    if (!form) return;

    const name = read(form, "name");
    const email = read(form, "email");
    const username = read(form, "username");

    if (!name || !email || !username) return setError("Complete your name, email and username.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setError("Enter a valid email address.");
    if (username.length < USERNAME_MIN_LENGTH) return setError(`Username must be at least ${USERNAME_MIN_LENGTH} characters.`);
    if (username.length > USERNAME_MAX_LENGTH) return setError(`Username must be at most ${USERNAME_MAX_LENGTH} characters.`);
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(username)) return setError("Start with a letter and use only letters, numbers or underscores.");

    setError(null);
    setSummary({ name, email, username });
    setStep(2);
  }

  function guardSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (step !== 2) {
      event.preventDefault();
      continueToSecurity();
      return;
    }

    const form = event.currentTarget;
    const password = read(form, "password");
    const confirmation = read(form, "confirmPassword");

    if (!read(form, "name") || !read(form, "email") || !read(form, "username")) {
      event.preventDefault();
      setError("Complete your name, email and username.");
      setStep(1);
      return;
    }
    if (password.length < 10) {
      event.preventDefault();
      setError("Password must be at least 10 characters.");
      return;
    }
    if (password !== confirmation) {
      event.preventDefault();
      setError("Passwords do not match.");
    }
  }

  const current = STEPS[step - 1] ?? STEPS[0];
  const progress = Math.round((step / STEPS.length) * 100);

  return (
    <form ref={formRef} action={action} onSubmit={guardSubmit} noValidate className="auth-onboarding">
      <div className="auth-onboarding-progress">
        <div className="auth-onboarding-progress-head">
          <p className="auth-section-label"><span>Create account</span><span>Step {step} of {STEPS.length}</span></p>
          <span className="auth-progress-value">{progress}%</span>
        </div>
        <ol className="auth-steps auth-steps--two" aria-label="Account creation steps">
          {STEPS.map((item, index) => {
            const number = (index + 1) as 1 | 2;
            const state = number < step ? "done" : number === step ? "current" : "todo";
            return (
              <li key={item.title} className={`auth-step auth-step--${state}`} aria-current={state === "current" ? "step" : undefined}>
                <span className="auth-step-number" aria-hidden>{state === "done" ? "✓" : number}</span>
                <span className="auth-step-label">{item.title}</span>
              </li>
            );
          })}
        </ol>
        <div className="auth-progress-meter" aria-hidden><span style={{ width: `${progress}%` }} /></div>
      </div>

      <div className="auth-onboarding-main">
        <div className="auth-step-heading">
          <p className="auth-eyebrow">Step {step} of {STEPS.length}</p>
          <h2 ref={headingRef} tabIndex={-1} className="auth-step-title">{current.title}</h2>
          <p className="auth-step-hint">{current.hint}</p>
        </div>

        {error ? (
          <p role="alert" className="auth-help auth-help-error mt-2">{error}</p>
        ) : null}

        <div hidden={step !== 1} className="auth-step-panel">
          <div className="space-y-4">
            <AuthField id="register-name" label="Full name" hint="Use the name your fellowship community knows you by.">
              <AuthInput id="register-name" name="name" autoComplete="name" required placeholder="First name and surname" aria-describedby="register-name-help" />
            </AuthField>

            <AuthField id="register-email" label="Email" hint="We will send a one-time verification code here.">
              <AuthInput id="register-email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" aria-describedby="register-email-help" />
            </AuthField>

            <AuthField
              id="register-username"
              label="Username"
              hint="3–30 characters. Start with a letter; letters, numbers or underscores. Usernames are case-insensitive."
            >
              <AuthInput
                id="register-username"
                name="username"
                autoComplete="username"
                required
                minLength={USERNAME_MIN_LENGTH}
                maxLength={USERNAME_MAX_LENGTH}
                pattern="[A-Za-z][A-Za-z0-9_]{2,29}"
                spellCheck={false}
                placeholder="e.g. grace_2026"
                aria-describedby="register-username-help"
              />
            </AuthField>
          </div>

          <div className="mt-4 flex justify-end">
            <button type="button" onClick={continueToSecurity} className="auth-submit auth-submit-inline">
              Continue <Icon name="arrowRight" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div hidden={step !== 2} className="auth-step-panel">
          <div className="mb-4 rounded-lg border border-[#111016]/10 bg-white/55 px-3 py-2 text-[11px] leading-5 text-[#6c6570]">
            <p><span className="font-semibold text-[#111016]">Name:</span> {summary.name}</p>
            <p><span className="font-semibold text-[#111016]">Email:</span> {summary.email}</p>
            <p><span className="font-semibold text-[#111016]">Username:</span> @{summary.username}</p>
          </div>

          <div className="space-y-4">
            <PasswordField
              name="password"
              label="Password"
              autoComplete="new-password"
              minLength={10}
              placeholder="At least 10 characters"
              hint="At least 10 characters. Letters, numbers and symbols are allowed."
            />

            <AuthField id="register-confirm-password" label="Confirm password" hint="Enter the same password again.">
              <AuthInput
                id="register-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                placeholder="Repeat your password"
                aria-describedby="register-confirm-password-help"
              />
            </AuthField>
          </div>

          <p className="mt-3 text-[11px] leading-5 text-[#6c6570]">
            We will send a verification code to your email. Your member profile is completed after verification.{" "}
            <Link className="auth-link" href="/privacy">Privacy notice</Link>
          </p>

          <div className="auth-step-actions">
            <button type="button" onClick={() => { setError(null); setStep(1); }} className="auth-secondary">
              Back
            </button>
            <SubmitButton label="Create account" pendingLabel="Creating account…" icon="arrowRight" className="auth-submit-inline" />
          </div>
        </div>
      </div>
    </form>
  );
}
