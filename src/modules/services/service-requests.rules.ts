export type ServiceStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "DECLINED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ARCHIVED";

const TRANSITIONS: Record<ServiceStatus, ServiceStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "DECLINED"],
  UNDER_REVIEW: ["APPROVED", "DECLINED"],
  APPROVED: ["SCHEDULED", "IN_PROGRESS", "DECLINED"],
  SCHEDULED: ["IN_PROGRESS", "DECLINED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: ["ARCHIVED"],
  DECLINED: ["ARCHIVED"],
  ARCHIVED: [],
};

export function canTransitionServiceStatus(from: ServiceStatus, to: ServiceStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function isTerminalServiceStatus(status: ServiceStatus): boolean {
  return status === "COMPLETED" || status === "ARCHIVED" || status === "DECLINED";
}
