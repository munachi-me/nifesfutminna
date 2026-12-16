"use client";

import { useState, useTransition } from "react";
import { adminLoginAction, lookupAdminPositionsAction } from "./actions";
import { PasswordField } from "@/components/auth/AuthFields";

interface Position {
  assignmentId: string;
  label: string;
}

export function AdminLoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [positions, setPositions] = useState<Position[]>([]);
  const [selected, setSelected] = useState("");
  const [lookupMessage, setLookupMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function lookup() {
    setLookupMessage("");
    setPositions([]);
    setSelected("");
    if (!identifier.trim()) {
      setLookupMessage("Enter the email or username on your member account.");
      return;
    }
    startTransition(async () => {
      const result = await lookupAdminPositionsAction(identifier);
      if (!result.ok) {
        setLookupMessage(
          result.reason === "RATE_LIMITED"
            ? "Too many lookups. Wait a minute and try again."
            : "Enter a valid email address or username.",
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
      <input type="hidden" name="identifier" value={identifier} />
      <div>
        <label htmlFor="admin-email" className="auth-label">
          Email or username
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="admin-email"
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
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
          <option value="">{positions.length === 0 ? "Enter your email or username first" : "Select a position"}</option>
          {positions.map((position) => (
            <option key={position.assignmentId} value={position.assignmentId}>
              {position.label}
            </option>
          ))}
        </select>
        {lookupMessage ? <p className="mt-2 text-xs leading-5 text-slate-500">{lookupMessage}</p> : null}
      </div>

      <PasswordField id="admin-password" name="password" label="Member account password" autoComplete="current-password" />

      <button
        type="submit"
        disabled={!selected || pending}
        className="auth-submit disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Checking…" : "Enter administration"}
      </button>
      <p className="text-xs leading-5 text-slate-500">
        This page uses your existing member email or username and password. It does not create a second administrator account.
      </p>
    </form>
  );
}
