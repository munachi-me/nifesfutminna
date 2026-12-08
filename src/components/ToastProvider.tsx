"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Toaster, toast } from "sonner";

const SUCCESS_MESSAGES: Record<string, string> = {
  created: "Created successfully.",
  updated: "Changes saved.",
  saved: "Changes saved.",
  assigned: "Assignment updated.",
  revoked: "Access removed.",
  decided: "Decision recorded.",
  marked: "Attendance recorded.",
  corrected: "Attendance corrected.",
  closed: "Attendance session closed.",
  registered: "Registration confirmed.",
  applied: "Application submitted.",
  withdrawn: "Application withdrawn.",
  left: "You left the group.",
  joined: "You joined the group.",
  checkedin: "Attendance recorded.",
  changed: "Password updated.",
  granted: "Role granted.",
  reconciled: "FYB Cord designations reconciled.",
  preferences: "Notification preferences saved.",
  storage: "Storage usage snapshot recorded.",
  welcome: "Welcome back.",
  loggedout: "You have been logged out.",
};

const ERROR_MESSAGES: Record<string, string> = {
  FORBIDDEN: "You do not have permission to perform that action.",
  NOT_FOUND: "That record no longer exists.",
  TITLE_REQUIRED: "Enter a title.",
  BODY_REQUIRED: "Enter the announcement content.",
  NAME_REQUIRED: "Enter a name.",
  INVALID_START: "Choose a valid start date and time.",
  INVALID_WINDOW: "The end time must be after the start time.",
  CAMPUS_REQUIRED: "Choose a campus.",
  UNIT_REQUIRED: "Choose a unit.",
  FAMILY_REQUIRED: "Choose a family.",
  DCG_REQUIRED: "Choose a DCG group.",
  DCG_GK_ONLY: "DCG currently operates at GK campus only.",
  EXPIRY_IN_PAST: "The expiry date must be in the future.",
  ALREADY_PENDING: "A request is already pending.",
  CONFIRM_REQUIRED: "Confirm that you understand the request before continuing.",
  NO_FILE: "Choose a file before uploading.",
  UPLOAD_FAILED: "The file could not be uploaded. Check the file type and size.",
  PASSWORD_TOO_SHORT: "Use a password with at least 10 characters.",
  CHANGE_FAILED: "The password could not be changed. Check your current password.",
  INVALID_LEVEL: "Choose a valid academic level.",
  INVALID_NAME: "Enter a name between 2 and 120 characters.",
  DESIGNATION_REQUIRED: "Enter a head designation.",
  GROUP_NOT_FOUND: "That DCG group no longer exists.",
  USER_NOT_FOUND: "That member account no longer exists.",
  ROLE_NOT_FOUND: "That role no longer exists.",
  INVALID_SYSTEM_ROLE: "That role cannot be assigned at system scope.",
  SUPER_ADMIN_IS_ENVIRONMENT_ONLY: "The Super Administrator is an environment account and cannot be granted here.",
  SELF_ASSIGN_FORBIDDEN: "You cannot grant yourself an additional administrative position.",
  SELF_REVOKE_FORBIDDEN: "You cannot remove your own administrative position.",
  FORUM_MISMATCH: "That family is not the member's current academic forum.",
  CAMPUS_MISMATCH: "The member and the position must belong to the same campus.",
  INVALID_POSITION: "Select a valid administrative position.",
  ALREADY_INACTIVE: "That assignment is already inactive.",
  PROGRAM_NOT_OPEN: "Registration is not open for that program.",
  NOT_ELIGIBLE: "You are not eligible for that program.",
  CAPACITY_REACHED: "That program is full.",
  REGISTRATION_NOT_OPEN: "That program does not require registration.",
  HAS_ATTENDANCE_HISTORY: "This program has attendance history and cannot be permanently deleted. Cancel it to retain those records.",
  DELETE_FAILED: "The record could not be deleted. No records were removed. Try again, or use the available cancel/archive action.",
  HAS_DEPENDENCIES: "This record still has linked data. Remove or archive the linked records first.",
};

const DEFAULT_ERROR = "That action could not be completed. Please review the form and try again.";

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const read = () => setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return theme;
}

export function AppToaster() {
  const theme = useTheme();
  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      closeButton
      richColors
      duration={4500}
      visibleToasts={4}
      toastOptions={{ className: "app-toast" }}
    />
  );
}

/**
 * Converts server-action redirect parameters into one toast per completed
 * navigation. Pages keep their field-level and inline error messages.
 */
export function QueryToasts() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastKey = useRef<string | null>(null);

  useEffect(() => {
    const key = `${pathname}?${searchParams.toString()}`;
    if (lastKey.current === key) return;
    lastKey.current = key;

    const deletion = searchParams.get("deletion");
    if (deletion === "requested" || deletion === "withdrawn") {
      toast.success(
        deletion === "requested" ? "Account deletion request submitted for review." : "Account deletion request withdrawn.",
        { id: key },
      );
      return;
    }

    const success = Object.keys(SUCCESS_MESSAGES).find((name) => searchParams.get(name));
    if (success) {
      toast.success(SUCCESS_MESSAGES[success], { id: key });
      return;
    }

    const error = searchParams.get("error");
    if (error) {
      toast.error(ERROR_MESSAGES[error] ?? DEFAULT_ERROR, { id: key });
    }
  }, [pathname, searchParams]);

  return null;
}
