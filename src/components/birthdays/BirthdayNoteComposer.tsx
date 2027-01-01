"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AppDialog } from "@/components/crud/AppDialog";
import { sendBirthdayNoteAction } from "@/app/(member)/birthday-note-actions";
import { BIRTHDAY_NOTE_MAX_LENGTH } from "@/modules/birthdays/birthday-note.rules";

const PRIVACY_OPTIONS = [
  {
    value: "PUBLIC",
    label: "Show my name publicly",
    detail: "The celebrant and other members can see your name beside this note.",
  },
  {
    value: "CELEBRANT_ONLY",
    label: "Hide my name publicly",
    detail: "Other members see the note without your name. The celebrant can see who sent it.",
  },
  {
    value: "ANONYMOUS",
    label: "Send anonymously",
    detail: "Neither the celebrant nor other members can identify you.",
  },
] as const;

const ERROR_MESSAGES: Record<string, string> = {
  UNAUTHENTICATED: "Please sign in again to send a birthday note.",
  FORBIDDEN: "Your account is not ready to send birthday notes yet.",
  RECIPIENT_NOT_FOUND: "That member is no longer available.",
  SELF_NOTE_NOT_ALLOWED: "You cannot send a birthday note to yourself.",
  BIRTHDAY_NOT_TODAY: "That member's birthday is no longer today.",
  INVALID_PRIVACY: "Choose who can see your name.",
  MESSAGE_REQUIRED: "Write a short birthday message first.",
  MESSAGE_TOO_LONG: `Keep the note within ${BIRTHDAY_NOTE_MAX_LENGTH} characters.`,
  INVALID_IDEMPOTENCY_KEY: "Please refresh the page and try again.",
  RATE_LIMITED: "You have sent enough notes to this celebrant today. Try again tomorrow.",
  SEND_FAILED: "The note could not be sent. Please try again.",
};

function newRequestKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function BirthdayNoteComposer({
  open,
  onClose,
  recipientId,
  recipientName,
}: {
  open: boolean;
  onClose: () => void;
  recipientId: string;
  recipientName: string;
}) {
  const router = useRouter();
  const formId = useId();
  const [message, setMessage] = useState("");
  const [privacy, setPrivacy] = useState("PUBLIC");
  const [requestKey, setRequestKey] = useState(newRequestKey);
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const characterCount = [...message].length;
  const busy = status === "sending";

  function close() {
    if (busy) return;
    onClose();
    if (status === "success") {
      setMessage("");
      setStatus("idle");
      setError(null);
      setRequestKey(newRequestKey());
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || status === "success") return;
    setError(null);
    setStatus("sending");
    startTransition(async () => {
      const result = await sendBirthdayNoteAction({
        recipientId,
        message,
        privacy,
        idempotencyKey: requestKey,
      });
      if (result.ok) {
        setStatus("success");
        setMessage("");
        setRequestKey(newRequestKey());
        toast.success(result.duplicate ? "That note was already sent." : "Birthday note sent.");
        router.refresh();
        return;
      }
      setStatus("error");
      setError(ERROR_MESSAGES[result.reason] ?? "The note could not be sent. Please try again.");
    });
  }

  return (
    <AppDialog
      open={open}
      onClose={close}
      title={`Send a birthday note to ${recipientName}`}
      description="Only the celebrant can read this note in their Received inbox. Notes expire at midnight WAT."
      size="md"
      busy={busy}
      closeOnBackdrop={!message}
      footer={
        status === "success" ? (
          <button type="button" className="btn-primary" onClick={close}>
            Done
          </button>
        ) : (
          <>
            <button type="button" className="btn-secondary" onClick={close} disabled={busy}>
              Cancel
            </button>
            <button type="submit" form={formId} className="btn-primary" disabled={busy || characterCount === 0}>
              {busy ? "Sending…" : "Send note"}
            </button>
          </>
        )
      }
    >
      {status === "success" ? (
        <div className="py-4 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[var(--app-brand-soft)] text-[var(--app-brand-text)]">
            <span aria-hidden="true" className="text-lg font-bold">✓</span>
          </span>
          <p className="mt-3 text-sm font-semibold text-[var(--app-text)]">Your birthday note is on its way.</p>
          <p className="mt-1 text-xs leading-5 text-[var(--app-text-muted)]">
            {privacy === "ANONYMOUS"
              ? "It will appear as anonymous to everyone, including the celebrant."
              : privacy === "CELEBRANT_ONLY"
                ? "Other members will see the note without your name; the celebrant can see who sent it."
                : "Your name will appear with the note."}
          </p>
        </div>
      ) : (
        <form id={formId} onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor={`${formId}-message`} className="text-xs font-semibold text-[var(--app-text)]">
              Birthday message
            </label>
            <textarea
              id={`${formId}-message`}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={BIRTHDAY_NOTE_MAX_LENGTH}
              rows={5}
              placeholder="Write something warm, personal and encouraging…"
              className="app-input mt-1.5 min-h-32 w-full resize-y"
              disabled={busy}
            />
            <div className="mt-1 flex items-center justify-between gap-3 text-[10px] text-[var(--app-text-muted)]">
              <span>Keep it kind and suitable for the whole fellowship.</span>
              <span className={characterCount > BIRTHDAY_NOTE_MAX_LENGTH ? "text-[var(--app-danger)]" : undefined}>
                {characterCount}/{BIRTHDAY_NOTE_MAX_LENGTH}
              </span>
            </div>
          </div>

          <fieldset>
            <legend className="text-xs font-semibold text-[var(--app-text)]">Who can see your name?</legend>
            <div className="mt-2 grid gap-2">
              {PRIVACY_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                    privacy === option.value
                      ? "border-[var(--app-brand)] bg-[var(--app-brand-soft)]"
                      : "border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-border-strong)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="privacy"
                    value={option.value}
                    checked={privacy === option.value}
                    onChange={() => setPrivacy(option.value)}
                    className="mt-0.5 accent-[var(--app-brand)]"
                    disabled={busy}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--app-text)]">{option.label}</span>
                    <span className="mt-0.5 block text-[11px] leading-4 text-[var(--app-text-muted)]">{option.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {error ? (
            <p role="alert" className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-soft)] px-3 py-2 text-xs leading-5 text-[var(--app-danger)]">
              {error}
            </p>
          ) : null}

          <p className="text-[10px] leading-4 text-[var(--app-text-subtle)]">
            Your note is private to the celebrant&apos;s inbox. The Today&apos;s Notes page shows the message according to your privacy choice and hides it after midnight WAT.
          </p>
        </form>
      )}
    </AppDialog>
  );
}
