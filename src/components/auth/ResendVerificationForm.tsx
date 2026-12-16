"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

function ResendButton({ cooldown }: { cooldown: number }) {
  const { pending } = useFormStatus();
  const disabled = pending || cooldown > 0;
  return (
    <button type="submit" disabled={disabled} className="auth-secondary" aria-live="polite">
      {pending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Send new code"}
    </button>
  );
}

export function ResendVerificationForm({
  action,
  email,
  sent,
}: {
  action: (formData: FormData) => void | Promise<void>;
  email: string;
  sent: boolean;
}) {
  const [cooldown, setCooldown] = useState(sent ? 60 : 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="email" value={email} />
      <ResendButton cooldown={cooldown} />
    </form>
  );
}
