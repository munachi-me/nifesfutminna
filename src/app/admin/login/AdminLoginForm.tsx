"use client";

import { useState, useTransition } from "react";
import { adminLoginAction, lookupAdminPositionsAction } from "./actions";

interface Position {
  assignmentId: string;
  label: string;
}

export function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [positions, setPositions] = useState<Position[]>([]);
  const [selected, setSelected] = useState("");
  const [lookupMessage, setLookupMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function lookup() {
    setLookupMessage("");
    setPositions([]);
    setSelected("");
    if (!email.trim()) {
      setLookupMessage("Enter the email address on your member account.");
      return;
    }
    startTransition(async () => {
      const result = await lookupAdminPositionsAction(email);
      if (!result.ok) {
        setLookupMessage(
          result.reason === "RATE_LIMITED"
            ? "Too many lookups. Wait a minute and try again."
            : "Enter a valid email address.",
        );
        return;
      }
      setPositions(result.positions);
      if (result.positions.length === 0) {
        setLookupMessage("No active administrative position is available for that account.");
        return;
      }
      setSelected(result.positions[0]?.assignmentId ?? "");
    });
  }

  return (
    <form action={adminLoginAction} className="space-y-5">
      <input type="hidden" name="email" value={email} />
      <div>
        <label htmlFor="admin-email" className="auth-label">
          Email address
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="admin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setPositions([]);
              setSelected("");
              setLookupMessage("");
            }}
            className="auth-input flex-1"
          />
          <button
            type="button"
            onClick={lookup}
            disabled={pending}
            className="rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {pending ? "Checking…" : "Find positions"}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="admin-position" className="auth-label">
          Administrative position
        </label>
        <select
          id="admin-position"
          name="assignmentId"
          required
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
          className="auth-input mt-1"
          disabled={positions.length === 0}
        >
          <option value="">{positions.length === 0 ? "Enter your email first" : "Select a position"}</option>
          {positions.map((position) => (
            <option key={position.assignmentId} value={position.assignmentId}>
              {position.label}
            </option>
          ))}
        </select>
        {lookupMessage ? <p className="mt-2 text-xs leading-5 text-slate-500">{lookupMessage}</p> : null}
      </div>

      <div>
        <label htmlFor="admin-password" className="auth-label">
          Member account password
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="auth-input mt-1"
        />
      </div>

      <button
        type="submit"
        disabled={!selected || pending}
        className="w-full rounded-xl bg-[#c2186f] px-4 py-3 text-sm font-bold text-white hover:bg-[#a9145f] disabled:cursor-not-allowed disabled:opacity-60"
      >
        Enter administration
      </button>
      <p className="text-xs leading-5 text-slate-500">
        This page uses your existing member email and password. It does not create a second administrator account.
      </p>
    </form>
  );
}
