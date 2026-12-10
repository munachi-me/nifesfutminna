"use client";

import { useRef, useState, type FormEvent } from "react";
import { PRAYER_CATEGORIES } from "@/content/prayer";
import { normalizePhoneNumber, PHONE_VALIDATION_MESSAGE } from "@/lib/validation/phone";

type SubmitState = "idle" | "loading" | "success" | "error";

export function PrayerRequestForm({ campuses }: { campuses: Array<{ key: string; name: string }> }) {
  const [state, setState] = useState<SubmitState>("idle");
  const [message, setMessage] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const phoneRef = useRef<HTMLInputElement>(null);
  const [submissionId, setSubmissionId] = useState(() =>
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "loading" || state === "success") return;
    const form = new FormData(event.currentTarget);
    const phone = normalizePhoneNumber(String(form.get("phone") ?? ""));
    if (!phone) {
      setPhoneError(PHONE_VALIDATION_MESSAGE);
      phoneRef.current?.focus();
      return;
    }
    setPhoneError("");
    setState("loading");
    setMessage("");

    try {
      const response = await fetch("/api/prayer-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campusKey: form.get("campusKey"),
          name: form.get("name"),
          email: form.get("email"),
          phone,
          request: form.get("request"),
          category: form.get("category"),
          contactConsent: form.get("contactConsent") === "on",
          submissionId,
          website: form.get("website"),
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setMessage(
          payload.error === "RATE_LIMITED"
            ? "Too many requests have been sent from this connection. Please wait a few minutes and try again."
            : payload.error === "INVALID_EMAIL"
              ? "Check the email address, or leave it blank if you prefer not to share one."
              : payload.error === "INVALID_PHONE"
                ? PHONE_VALIDATION_MESSAGE
                : "We could not send your request. Check the form and try again.",
        );
        setState("error");
        return;
      }
      setState("success");
    } catch {
      setMessage("We could not send your request. Check your connection and try again.");
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 sm:p-8" role="status">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-700">Request received</p>
        <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.04em]">You are not praying alone.</h2>
        <p className="mt-3 max-w-xl text-sm leading-7 text-emerald-900/80">
          Your request has been received privately by the prayer team. It will not be published or shared outside the authorised prayer team.
        </p>
        <button
          type="button"
          onClick={() => {
            setSubmissionId(globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
            setState("idle");
            setMessage("");
          }}
          className="public-btn public-btn-dark mt-6"
        >
          Submit another request
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-[#ded4c4] bg-white p-5 shadow-[0_20px_60px_-40px_rgba(23,22,46,0.35)] sm:p-8">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl text-[#17162e]">Share a prayer request</h2>
        <p className="text-xs leading-6 text-[#6c6570]">
          Private by default. Only the authorised campus prayer team can read it.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="field-label">
          Campus <span className="font-normal text-[#8a8175]">(required to route your request)</span>
          <select name="campusKey" required className="field">
            <option value="">Select campus</option>
            {campuses.map((campus) => (
              <option key={campus.key} value={campus.key}>{campus.name}</option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Category <span className="font-normal text-[#8a8175]">(optional)</span>
          <select name="category" className="field" defaultValue="">
            <option value="">Choose a category</option>
            {PRAYER_CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Name <span className="font-normal text-[#8a8175]">(optional)</span>
          <input name="name" autoComplete="name" maxLength={120} className="field" />
        </label>
        <label className="field-label">
          Email <span className="font-normal text-[#8a8175]">(optional)</span>
          <input name="email" type="email" autoComplete="email" maxLength={254} className="field" />
        </label>
        <label className="field-label sm:col-span-2">
          Phone number
          <input
            ref={phoneRef}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            maxLength={24}
            placeholder="0803 123 4567 or +234 803 123 4567"
            aria-invalid={phoneError ? "true" : undefined}
            aria-describedby={phoneError ? "prayer-phone-help prayer-phone-error" : "prayer-phone-help"}
            className={`field ${phoneError ? "border-red-400" : ""}`}
            onChange={() => phoneError && setPhoneError("")}
          />
          <span id="prayer-phone-help" className="mt-1 block text-[11px] font-normal leading-5 text-[#8a8175]">
            Required so the authorised campus prayer team can follow up about this request only. It is never shown publicly and is not added to any unrelated contact or marketing list.
          </span>
          {phoneError ? <span id="prayer-phone-error" role="alert" className="mt-1 block text-[11px] font-semibold leading-5 text-red-600">{phoneError}</span> : null}
        </label>
        <label className="field-label sm:col-span-2">
          Prayer request
          <textarea
            name="request"
            required
            minLength={5}
            maxLength={4000}
            rows={7}
            className="field"
            placeholder="Share what you would like the prayer team to bring before God."
          />
        </label>
        <label className="flex items-start gap-3 text-xs leading-5 text-[#5c5661] sm:col-span-2">
          <input name="contactConsent" type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#c2186f]" />
          <span>I am comfortable being contacted about this request by email or phone. My phone number is used only for this prayer-request follow-up.</span>
        </label>
        <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
      </div>

      {state === "error" ? (
        <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700" role="alert">
          {message}
        </p>
      ) : null}

      <button type="submit" disabled={state === "loading"} className="public-btn public-btn-dark mt-6 disabled:cursor-not-allowed disabled:opacity-60">
        {state === "loading" ? "Sending request…" : "Send request"}
      </button>
      <p className="mt-4 text-xs leading-6 text-[#8a8175]">
        Your request is never published. Your phone number is visible only to authorised prayer-team administrators and is used only to follow up on this request. Do not include emergency or urgent medical information.
      </p>
    </form>
  );
}
