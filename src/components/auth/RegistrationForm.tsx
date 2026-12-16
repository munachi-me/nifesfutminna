"use client";

import { PasswordField, SubmitButton } from "@/components/auth/AuthFields";
import { USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from "@/modules/registration/username";

export function RegistrationForm({ action }: { action: (formData: FormData) => void | Promise<void> }) {
  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="register-name" className="auth-label">Full name</label>
        <input id="register-name" name="name" autoComplete="name" required className="auth-input" />
      </div>
      <div>
        <label htmlFor="register-email" className="auth-label">Email</label>
        <input id="register-email" name="email" type="email" autoComplete="email" required className="auth-input" />
      </div>
      <div>
        <label htmlFor="register-username" className="auth-label">Username</label>
        <input
          id="register-username"
          name="username"
          autoComplete="username"
          required
          minLength={USERNAME_MIN_LENGTH}
          maxLength={USERNAME_MAX_LENGTH}
          pattern="[A-Za-z][A-Za-z0-9_]{2,29}"
          spellCheck={false}
          className="auth-input"
          aria-describedby="register-username-hint"
        />
        <p id="register-username-hint" className="mt-1.5 text-[11px] leading-5 text-[#6c6570]">
          3–30 characters. Start with a letter; use letters, numbers or underscores. Usernames are case-insensitive.
        </p>
      </div>
      <PasswordField
        name="password"
        label="Password"
        autoComplete="new-password"
        minLength={10}
        placeholder="At least 10 characters"
        hint="At least 10 characters. Letters, numbers and symbols are allowed."
      />
      <SubmitButton label="Create account" pendingLabel="Creating account…" />
      <p className="text-xs leading-5 text-[#6c6570]">
        We will send a verification code to your email. Your profile is completed after verification.
      </p>
    </form>
  );
}
