"use client";

import { useRef, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { BirthdayFields } from "@/components/birthdays/BirthdayFields";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { MONTH_NAMES, daysInMonth } from "@/modules/birthdays/birthday.rules";

const STEPS = [
  { title: "Personal information", hint: "Your name and how the fellowship can reach you." },
  { title: "Academic information", hint: "Your department and current academic level." },
  { title: "Campus and location", hint: "Your campus and where you are based." },
  { title: "Profile photograph", hint: "A clear photo helps leaders and members recognise you." },
  { title: "Review and finish", hint: "Check your profile before opening the portal." },
] as const;

type Step = 1 | 2 | 3 | 4 | 5;
type Errors = Record<string, string>;

const FIELD_STEPS: Record<string, Step> = {
  name: 1,
  phone: 1,
  gender: 1,
  birthdayDay: 1,
  birthdayMonth: 1,
  campus: 3,
  level: 2,
  department: 2,
  location: 3,
  photo: 4,
};

function validate(form: HTMLFormElement, step: Step, hasPhoto: boolean): Errors {
  const data = new FormData(form);
  const errors: Errors = {};
  const value = (name: string) => String(data.get(name) ?? "").trim();

  if (step === 1) {
    if (!value("name")) errors.name = "Enter your full name.";
    if (!value("phone")) errors.phone = "Enter your phone number.";
    if (!value("gender")) errors.gender = "Select your gender.";
    const month = Number(value("birthdayMonth"));
    const day = Number(value("birthdayDay"));
    if (!month || !day) errors.birthday = "Select your birth day and month.";
    else if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(day) || day < 1 || day > daysInMonth(month)) {
      errors.birthday = "Select a valid birth day for the chosen month.";
    }
  }

  if (step === 2) {
    if (!value("level")) errors.level = "Select your academic level.";
    if (!value("department")) errors.department = "Enter your department.";
  }

  if (step === 3) {
    if (!value("campus")) errors.campus = "Select your campus.";
    if (!value("location")) errors.location = "Enter your hostel, lodge or area.";
  }

  if (step === 4 && !hasPhoto) {
    const photo = data.get("photo");
    if (!(photo instanceof File) || photo.size === 0) errors.photo = "Upload a profile picture.";
    else if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) errors.photo = "Use a JPG, PNG or WebP image.";
    else if (photo.size > 5 * 1024 * 1024) errors.photo = "Use an image under 5 MB.";
  }

  return errors;
}

function validateAll(form: HTMLFormElement, hasPhoto: boolean): Errors {
  return {
    ...validate(form, 1, hasPhoto),
    ...validate(form, 2, hasPhoto),
    ...validate(form, 3, hasPhoto),
    ...validate(form, 4, hasPhoto),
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

function FinishButton({ disabled }: { disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || disabled} aria-busy={pending || undefined} className="auth-submit">
      {pending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden /> : null}
      {pending ? "Saving profile…" : "Finish and open portal"}
    </button>
  );
}

export interface OnboardingInitialValues {
  name: string;
  email: string;
  username: string | null;
  phone: string | null;
  gender: string | null;
  campus: string | null;
  department: string | null;
  level: string | null;
  location: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  hasPhoto: boolean;
}

export function ProfileOnboardingForm({
  action,
  initial,
}: {
  action: (formData: FormData) => void | Promise<void>;
  initial: OnboardingInitialValues;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<Errors>({});
  const [summary, setSummary] = useState<Record<string, string>>({});

  function goTo(next: Step, clearErrors = true) {
    setStep(next);
    if (clearErrors) setErrors({});
    window.requestAnimationFrame(() => headingRef.current?.focus());
  }

  function next() {
    const form = formRef.current;
    if (!form) return;
    const found = validate(form, step, initial.hasPhoto);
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
        phone: String(data.get("phone") ?? ""),
        gender: String(data.get("gender") ?? ""),
        birthday: month && data.get("birthdayDay") ? `${MONTH_NAMES[month - 1]} ${data.get("birthdayDay")}` : "Not set",
        campus: String(data.get("campus") ?? ""),
        level: String(data.get("level") ?? "") ? `${data.get("level")}L` : "",
        department: String(data.get("department") ?? ""),
        location: String(data.get("location") ?? ""),
        photo: photo instanceof File && photo.size > 0 ? photo.name : initial.hasPhoto ? "Current photo kept" : "Not uploaded",
      });
      goTo(5);
      return;
    }
    goTo((step + 1) as Step);
  }

  function previous() {
    if (step > 1) goTo((step - 1) as Step);
  }

  function guardSubmit(event: FormEvent<HTMLFormElement>) {
    const found = validateAll(event.currentTarget, initial.hasPhoto);
    if (Object.keys(found).length === 0) return;
    event.preventDefault();
    setErrors(found);
    const firstStep = Object.keys(found)
      .map((key) => FIELD_STEPS[key] ?? 1)
      .sort((a, b) => a - b)[0] as Step | undefined;
    if (firstStep) goTo(firstStep, false);
  }

  const current = STEPS[step - 1] ?? STEPS[0];

  return (
    <form ref={formRef} action={action} onSubmit={guardSubmit} noValidate className="auth-onboarding">
      <div className="auth-onboarding-progress">
        <div className="auth-onboarding-progress-head">
          <p className="auth-section-label"><span>Profile setup</span><span>Step {step} of {STEPS.length}</span></p>
          <span className="auth-progress-value">{Math.round((step / STEPS.length) * 100)}%</span>
        </div>
        <ol className="auth-steps" aria-label="Profile completion steps">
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
        <div className="auth-progress-meter" aria-hidden><span style={{ width: `${(step / STEPS.length) * 100}%` }} /></div>
      </div>

      <div className="auth-onboarding-main">
        <div className="auth-step-heading">
          <p className="auth-eyebrow">Step {step} of {STEPS.length}</p>
          <h2 ref={headingRef} tabIndex={-1} className="auth-step-title">{current.title}</h2>
          <p className="auth-step-hint">{current.hint}</p>
        </div>

      <div hidden={step !== 1} className="auth-step-panel">
        <div className="mb-4 rounded-lg border border-[#111016]/10 bg-white/55 px-3 py-2 text-[11px] leading-5 text-[#6c6570]">
          <p><span className="font-semibold text-[#111016]">Email:</span> {initial.email}</p>
          {initial.username ? <p><span className="font-semibold text-[#111016]">Username:</span> @{initial.username}</p> : null}
        </div>
        <div className="space-y-4">
          <div>
            <label htmlFor="onboarding-name" className="auth-label">Full name</label>
            <input id="onboarding-name" name="name" defaultValue={initial.name} autoComplete="name" className="auth-input" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "onboarding-name-error" : undefined} />
            <ErrorText id="onboarding-name-error" message={errors.name} />
          </div>
          <div>
            <label htmlFor="onboarding-phone" className="auth-label">Phone</label>
            <input id="onboarding-phone" name="phone" type="tel" inputMode="tel" defaultValue={initial.phone ?? ""} autoComplete="tel" className="auth-input" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "onboarding-phone-error" : undefined} />
            <ErrorText id="onboarding-phone-error" message={errors.phone} />
          </div>
          <div>
            <label htmlFor="onboarding-gender" className="auth-label">Gender</label>
            <select id="onboarding-gender" name="gender" defaultValue={initial.gender ?? ""} className="auth-input" aria-invalid={Boolean(errors.gender)} aria-describedby={errors.gender ? "onboarding-gender-error" : undefined}>
              <option value="">Select</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
            <ErrorText id="onboarding-gender-error" message={errors.gender} />
          </div>
          <BirthdayFields defaultDay={initial.birthdayDay} defaultMonth={initial.birthdayMonth} required variant="auth" />
          <ErrorText id="onboarding-birthday-error" message={errors.birthday} />
        </div>
      </div>

      <div hidden={step !== 2} className="auth-step-panel">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="onboarding-level" className="auth-label">Academic level</label>
            <select id="onboarding-level" name="level" defaultValue={initial.level ?? ""} className="auth-input" aria-invalid={Boolean(errors.level)} aria-describedby={errors.level ? "onboarding-level-error" : undefined}>
              <option value="">Select</option>
              {["100", "200", "300", "400", "500"].map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
            <ErrorText id="onboarding-level-error" message={errors.level} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="onboarding-department" className="auth-label">Department</label>
            <input id="onboarding-department" name="department" defaultValue={initial.department ?? ""} className="auth-input" aria-invalid={Boolean(errors.department)} aria-describedby={errors.department ? "onboarding-department-error" : undefined} />
            <ErrorText id="onboarding-department-error" message={errors.department} />
          </div>
        </div>
      </div>

      <div hidden={step !== 3} className="auth-step-panel">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="onboarding-campus" className="auth-label">Campus</label>
            <select id="onboarding-campus" name="campus" defaultValue={initial.campus ?? ""} className="auth-input" aria-invalid={Boolean(errors.campus)} aria-describedby={errors.campus ? "onboarding-campus-error" : undefined}>
              <option value="">Select</option>
              <option value="GK">GK</option>
              <option value="BOSSO">Bosso</option>
            </select>
            <ErrorText id="onboarding-campus-error" message={errors.campus} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="onboarding-location" className="auth-label">Location (hostel, lodge or area)</label>
            <input id="onboarding-location" name="location" defaultValue={initial.location ?? ""} className="auth-input" aria-invalid={Boolean(errors.location)} aria-describedby={errors.location ? "onboarding-location-error" : undefined} />
            <ErrorText id="onboarding-location-error" message={errors.location} />
          </div>
        </div>
      </div>

      <div hidden={step !== 4} className="auth-step-panel">
        <div className="space-y-3">
          <label htmlFor="onboarding-photo" className="auth-label">Profile photograph {initial.hasPhoto ? <span className="font-medium normal-case tracking-normal text-[#6c6570]">(replace optional)</span> : null}</label>
          <OptimizedFileInput
            id="onboarding-photo"
            name="photo"
            profile="PROFILE_PHOTO"
            accept="image/jpeg,image/png,image/webp"
            required={!initial.hasPhoto}
            className="block w-full rounded-lg border border-dashed border-[#111016]/25 bg-white/70 px-3 py-2.5 text-sm text-[#5c5661] file:mr-3 file:rounded-full file:border-0 file:bg-[#111016] file:px-4 file:py-2 file:text-xs file:font-extrabold file:text-white hover:border-[#c2186f]"
          />
          <p className="text-[11px] leading-5 text-[#6c6570]">
            {initial.hasPhoto ? "A profile photo is already on file. Upload a new one only if you want to replace it." : "JPG, PNG or WebP; maximum 5 MB."}
          </p>
          <ErrorText id="onboarding-photo-error" message={errors.photo} />
        </div>
      </div>

      <div hidden={step !== 5} className="auth-step-panel">
        <dl className="auth-review">
          {[
            ["Name", summary.name, 1],
            ["Phone", summary.phone, 1],
            ["Gender", summary.gender === "MALE" ? "Male" : summary.gender === "FEMALE" ? "Female" : summary.gender, 1],
            ["Birthday", summary.birthday, 1],
            ["Campus", summary.campus, 3],
            ["Academic level", summary.level, 2],
            ["Department", summary.department, 2],
            ["Location", summary.location, 3],
            ["Profile photograph", summary.photo, 4],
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
          Finishing adds this profile to your existing account. No second account is created.
        </p>
      </div>

        <div className="auth-step-actions">
          {step > 1 ? (
            <button type="button" onClick={previous} className="auth-secondary">Back</button>
          ) : <span />}
          {step < 5 ? (
            <button type="button" onClick={next} className="auth-submit auth-submit-inline">Continue</button>
          ) : (
            <FinishButton />
          )}
        </div>
      </div>
    </form>
  );
}
