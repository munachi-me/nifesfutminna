"use client";

import { useId, useState } from "react";
import { MONTH_NAMES, daysInMonth } from "@/modules/birthdays/birthday.rules";

export function BirthdayFields({
  defaultDay,
  defaultMonth,
  required = false,
  variant = "field",
  legend = "Birthday",
  hint = "We only use the day and month for birthday celebrations and reminders. No birth year is collected.",
}: {
  defaultDay?: number | null;
  defaultMonth?: number | null;
  required?: boolean;
  variant?: "auth" | "field";
  legend?: string;
  hint?: string;
}) {
  const id = useId();
  const [month, setMonth] = useState(defaultMonth ? String(defaultMonth) : "");
  const [day, setDay] = useState(defaultDay ? String(defaultDay) : "");
  const maxDay = month ? daysInMonth(Number(month)) : 31;
  const inputClass = variant === "auth" ? "auth-input" : "field";

  function changeMonth(value: string) {
    setMonth(value);
    if (!value) return;
    const nextMax = daysInMonth(Number(value));
    if (day && Number(day) > nextMax) setDay(String(nextMax));
  }

  return (
    <fieldset className="min-w-0">
      <legend className={variant === "auth" ? "auth-label" : "field-label"}>{legend}{required ? "" : " (optional)"}</legend>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <label htmlFor={`${id}-day`} className="sr-only">Birth day</label>
        <select
          id={`${id}-day`}
          name="birthdayDay"
          required={required}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          className={inputClass}
          aria-label="Birth day"
        >
          <option value="">Day</option>
          {Array.from({ length: maxDay }, (_, index) => index + 1).map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
        <label htmlFor={`${id}-month`} className="sr-only">Birth month</label>
        <select
          id={`${id}-month`}
          name="birthdayMonth"
          required={required}
          value={month}
          onChange={(event) => changeMonth(event.target.value)}
          className={inputClass}
          aria-label="Birth month"
        >
          <option value="">Month</option>
          {MONTH_NAMES.map((name, index) => (
            <option key={name} value={index + 1}>{name}</option>
          ))}
        </select>
      </div>
      <p className={variant === "auth" ? "mt-1.5 text-xs leading-5 text-[#6c6570]" : "mt-1.5 text-xs leading-5 text-[var(--app-text-muted)]"}>{hint}</p>
    </fieldset>
  );
}
