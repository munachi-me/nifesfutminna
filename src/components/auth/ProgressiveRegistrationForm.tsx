"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { BirthdayFields } from "@/components/birthdays/BirthdayFields";
import { PasswordField } from "@/components/auth/AuthFields";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { MONTH_NAMES, daysInMonth } from "@/modules/birthdays/birthday.rules";

const STEPS = [
  { title: "Account details", hint: "Your name, email and password." },
  { title: "Personal details", hint: "How the fellowship can reach you." },
  { title: "Academic details", hint: "Campus, department and level." },
  { title: "Profile and location", hint: "Where you are and how you appear." },
  { title: "Review and submit", hint: "Check everything before joining." },
] as const;

type Step = 1 | 2 | 3 | 4 | 5;
type Errors = Record<string, string>;

const FIELD_STEPS: Record<string, Step> = {
  name: 1,
  email: 1,
  password: 1,
  phone: 2,
  gender: 2,
  birthdayDay: 2,
  birthdayMonth: 2,
  campus: 3,
  level: 3,
  department: 3,
  location: 4,
  photo: 4,
};

function validate(form: HTMLFormElement, step: Step): Errors {
  const data = new FormData(form);
  const errors: Errors = {};
  const value = (name: string) => String(data.get(name) ?? "").trim();

  if (step === 1) {
    if (!value("name")) errors.name = "Enter your full name.";
    const email = value("email");
    if (!email) errors.email = "Enter your email address.";
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = "Enter a valid email address.";
    const password = value("password");
    if (!password) errors.password = "Create a password.";
    else if (password.length < 10) errors.password = "Use at least 10 characters.";
  }

  if (step === 2) {
    if (!value("phone")) errors.phone = "Enter your phone number.";
    if (!value("gender")) errors.gender = "Select your gender.";
    const month = Number(value("birthdayMonth"));
    const day = Number(value("birthdayDay"));
    if (!month || !day) errors.birthday = "Select your birth day and month.";
    else if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(day) || day < 1 || day > daysInMonth(month)) {
      errors.birthday = "Select a valid birth day for the chosen month.";
    }
  }

  if (step === 3) {
    if (!value("campus")) errors.campus = "Select your campus.";
    if (!value("level")) errors.level = "Select your academic level.";
    if (!value("department")) errors.department = "Enter your department.";
  }

  if (step === 4) {
    if (!value("location")) errors.location = "Enter your hostel, lodge or area.";
    const photo = data.get("photo");
    if (!(photo instanceof File) || photo.size === 0) errors.photo = "Upload a profile picture.";
    else if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) errors.photo = "Use a JPG, PNG or WebP image.";
    else if (photo.size > 5 * 1024 * 1024) errors.photo = "Use an image under 5 MB.";
  }

  return errors;
}

function validateAll(form: HTMLFormElement): Errors {
  return {
    ...validate(form, 1),
    ...validate(form, 2),
    ...validate(form, 3),
    ...validate(form, 4),
  };
}

function ErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-[11px] leading-5 text-[#b42318]">
      {message}
    </p>
  );
}

function StepSubmitButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="button" onClick={onClick} disabled={pending || disabled} aria-busy={pending || undefined} className="auth-submit">
      {pending ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
      ) : null}
      {pending ? "Creating account…" : "Create account"}
      <span className="sr-only" role="status" aria-live="polite">{pending ? "Creating account" : ""}</span>
    </button>
  );
}

export function ProgressiveRegistrationForm({
  action,
}: {
  action: (formData: FormData) => void | Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<Errors>({});
  const [summary, setSummary] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  function goTo(next: Step, clearErrors = true) {
    setStep(next);
    if (clearErrors) setErrors({});
    window.requestAnimationFrame(() => headingRef.current?.focus());
  }

  function next() {
    const form = formRef.current;
    if (!form) return;
    const found = validate(form, step);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      const first = Object.keys(found).find((key) => FIELD_STEPS[key] === step);
      if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setErrors({});
    if (step === 4) {
      const data = new FormData(form);
      const month = Number(data.get("birthdayMonth"));
      const photo = data.get("photo");
      setSummary({
        name: String(data.get("name") ?? ""),
        email: String(data.get("email") ?? ""),
        phone: String(data.get("phone") ?? ""),
        gender: String(data.get("gender") ?? ""),
        birthday: month && data.get("birthdayDay") ? `${MONTH_NAMES[month - 1]} ${data.get("birthdayDay")}` : "Not set",
        campus: String(data.get("campus") ?? ""),
        level: String(data.get("level") ?? "") ? `${data.get("level")}L` : "",
        department: String(data.get("department") ?? ""),
        location: String(data.get("location") ?? ""),
        matricNumber: String(data.get("matricNumber") ?? "") || "Not provided",
        photo: photo instanceof File && photo.size > 0 ? photo.name : "Not uploaded",
      });
      goTo(5);
      return;
    }
    goTo((step + 1) as Step);
  }

  function previous() {
    if (step > 1) goTo((step - 1) as Step);
  }

  function submit() {
    const form = formRef.current;
    if (!form || submitting) return;
    const found = validateAll(form);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      const firstStep = Object.keys(found)
        .map((key) => FIELD_STEPS[key] ?? 1)
        .sort((a, b) => a - b)[0] as Step | undefined;
      if (firstStep) goTo(firstStep, false);
      return;
    }
    setErrors({});
    setSubmitting(true);
    form.requestSubmit();
  }

  const current = STEPS[step - 1] ?? STEPS[0];

  return (
    <form ref={formRef} action={action} noValidate className="space-y-5">
      <ol className="auth-steps" aria-label="Registration steps">
        {STEPS.map((item, index) => {
          const number = (index + 1) as Step;
          const state = number < step ? "done" : number === step ? "current" : "todo";
          return (
            <li key={item.title} className={`auth-step auth-step--${state}`} aria-current={state === "current" ? "step" : undefined}>
              <span className="auth-step-number" aria-hidden>{state === "done" ? "✓" : number}</span>
              <span className="auth-step-label">{item.title}</span>
            </li>
          );
        })}
      </ol>

      <div className="auth-step-heading">
        <p className="auth-eyebrow">Step {step} of {STEPS.length}</p>
        <h2 ref={headingRef} tabIndex={-1} className="auth-step-title">{current.title}</h2>
        <p className="auth-step-hint">{current.hint}</p>
      </div>

      <div hidden={step !== 1} className="auth-step-panel">
        <div className="space-y-4">
          <div>
            <label htmlFor="register-name" className="auth-label">Full name</label>
            <input id="register-name" name="name" autoComplete="name" className="auth-input" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "register-name-error" : undefined} />
            <ErrorText id="register-name-error" message={errors.name} />
          </div>
          <div>
            <label htmlFor="register-email" className="auth-label">Email</label>
            <input id="register-email" name="email" type="email" autoComplete="email" className="auth-input" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "register-email-error" : undefined} />
            <ErrorText id="register-email-error" message={errors.email} />
          </div>
          <PasswordField name="password" label="Password" autoComplete="new-password" minLength={10} placeholder="At least 10 characters" hint="At least 10 characters." />
          <ErrorText id="register-password-error" message={errors.password} />
        </div>
      </div>

      <div hidden={step !== 2} className="auth-step-panel">
        <div className="space-y-4">
          <div>
            <label htmlFor="register-phone" className="auth-label">Phone</label>
            <input id="register-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" className="auth-input" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "register-phone-error" : undefined} />
            <ErrorText id="register-phone-error" message={errors.phone} />
          </div>
          <div>
            <label htmlFor="register-gender" className="auth-label">Gender</label>
            <select id="register-gender" name="gender" className="auth-input" aria-invalid={Boolean(errors.gender)} aria-describedby={errors.gender ? "register-gender-error" : undefined}>
              <option value="">Select</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
            <ErrorText id="register-gender-error" message={errors.gender} />
          </div>
          <BirthdayFields required variant="auth" />
          <ErrorText id="register-birthday-error" message={errors.birthday} />
        </div>
      </div>

      <div hidden={step !== 3} className="auth-step-panel">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-campus" className="auth-label">Campus</label>
            <select id="register-campus" name="campus" className="auth-input" aria-invalid={Boolean(errors.campus)} aria-describedby={errors.campus ? "register-campus-error" : undefined}>
              <option value="">Select</option>
              <option value="GK">Gidan Kwano (GK)</option>
              <option value="BOSSO">Bosso</option>
            </select>
            <ErrorText id="register-campus-error" message={errors.campus} />
          </div>
          <div>
            <label htmlFor="register-level" className="auth-label">Academic level</label>
            <select id="register-level" name="level" className="auth-input" aria-invalid={Boolean(errors.level)} aria-describedby={errors.level ? "register-level-error" : undefined}>
              <option value="">Select</option>
              {["100", "200", "300", "400", "500"].map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
            <ErrorText id="register-level-error" message={errors.level} />
          </div>
          <div>
            <label htmlFor="register-department" className="auth-label">Department</label>
            <input id="register-department" name="department" className="auth-input" aria-invalid={Boolean(errors.department)} aria-describedby={errors.department ? "register-department-error" : undefined} />
            <ErrorText id="register-department-error" message={errors.department} />
          </div>
          <div>
            <label htmlFor="register-matric" className="auth-label">Matric number <span className="font-medium normal-case tracking-normal text-[#6c6570]">(optional)</span></label>
            <input id="register-matric" name="matricNumber" className="auth-input" />
          </div>
        </div>
      </div>

      <div hidden={step !== 4} className="auth-step-panel">
        <div className="space-y-4">
          <div>
            <label htmlFor="register-location" className="auth-label">Location (hostel or lodge)</label>
            <input id="register-location" name="location" className="auth-input" aria-invalid={Boolean(errors.location)} aria-describedby={errors.location ? "register-location-error" : undefined} />
            <ErrorText id="register-location-error" message={errors.location} />
          </div>
          <div>
            <label htmlFor="register-photo" className="auth-label">Upload a photo <span className="font-medium normal-case tracking-normal text-[#6c6570]">(required, max 5 MB)</span></label>
            <OptimizedFileInput
              id="register-photo"
              name="photo"
              profile="PROFILE_PHOTO"
              accept="image/jpeg,image/png,image/webp"
              required
              className="block w-full rounded-lg border border-dashed border-[#111016]/25 bg-white/70 px-3 py-2.5 text-sm text-[#5c5661] file:mr-3 file:rounded-full file:border-0 file:bg-[#111016] file:px-4 file:py-2 file:text-xs file:font-extrabold file:text-white hover:border-[#c2186f]"
            />
            <p className="mt-1.5 text-[11px] leading-5 text-[#6c6570]">JPG, PNG or WebP; maximum 5 MB.</p>
            <ErrorText id="register-photo-error" message={errors.photo} />
          </div>
        </div>
      </div>

      <div hidden={step !== 5} className="auth-step-panel">
        <dl className="auth-review">
          {[
            ["Name", summary.name, 1],
            ["Email", summary.email, 1],
            ["Phone", summary.phone, 2],
            ["Gender", summary.gender === "MALE" ? "Male" : summary.gender === "FEMALE" ? "Female" : summary.gender, 2],
            ["Birthday", summary.birthday, 2],
            ["Campus", summary.campus === "GK" ? "Gidan Kwano (GK)" : summary.campus, 3],
            ["Academic level", summary.level, 3],
            ["Department", summary.department, 3],
            ["Matric number", summary.matricNumber, 3],
            ["Location", summary.location, 4],
            ["Profile picture", summary.photo, 4],
          ].map(([label, value, target]) => (
            <div key={String(label)} className="auth-review-row">
              <dt>{label}</dt>
              <dd>{value || "Not set"}</dd>
              <button type="button" className="auth-review-edit" onClick={() => goTo(target as Step)} aria-label={`Edit ${label}`}>
                Edit
              </button>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs leading-5 text-[#6c6570]">
          We will send a 6-digit verification code after your account is created. Check spam or promotions if it does not arrive.
        </p>
      </div>

      <div className="auth-step-actions">
        {step > 1 ? (
          <button type="button" onClick={previous} className="auth-secondary" disabled={submitting}>Back</button>
        ) : <span />}
        {step < 5 ? (
          <button type="button" onClick={next} className="auth-submit auth-submit-inline">Continue</button>
        ) : (
          <StepSubmitButton onClick={submit} disabled={submitting} />
        )}
      </div>
      {submitting ? <p className="sr-only" role="status" aria-live="polite">Submitting registration</p> : null}
      <p className="text-xs leading-5 text-[#6c6570]">
        Your account is created only when you submit the final step.
      </p>
    </form>
  );
}
