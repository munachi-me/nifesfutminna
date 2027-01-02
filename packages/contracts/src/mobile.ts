export type MobilePlatform = "ANDROID" | "IOS" | "WEB";

export interface MobileTag {
  key: string;
  name: string;
}

export interface MobileUnitSummary {
  id: string;
  name: string;
  alias: string | null;
  headDesignation: string;
  role: "MEMBER" | "EXECUTIVE" | "HEAD" | null;
  status: "ACTIVE" | "PENDING" | null;
  memberCount?: number;
}

export interface MobileFamilySummary {
  id: string;
  name: string;
  level: string;
  role: "MEMBER" | "EXECUTIVE" | "HEAD" | null;
  status: "ACTIVE" | "PENDING" | null;
  headName: string | null;
}

export interface MobileDcgSummary {
  id: string;
  name: string;
  locationName: string | null;
  role: string | null;
  status: "ACTIVE" | "PENDING" | null;
}

export interface MobileAdminPosition {
  assignmentId: string;
  label: string;
  scopeType: string;
  campusKey?: string | null;
}

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  username: string | null;
  emailVerified: boolean;
  onboardingCompletedAt: string | null;
  hasPhoto: boolean;
  photoUrl: string | null;
  campusId: string | null;
  campusKey: string | null;
  campusName: string | null;
  department: string | null;
  academicLevel: string | null;
  location: string | null;
  phone: string | null;
  gender: "MALE" | "FEMALE" | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayVisible: boolean;
  birthdayPublic: boolean;
  tags: MobileTag[];
  units: MobileUnitSummary[];
  families: MobileFamilySummary[];
  dcgGroups: MobileDcgSummary[];
  permissions: string[];
  adminPositions: MobileAdminPosition[];
}

export interface MobileLoginRequest {
  identifier: string;
  password: string;
}

export interface MobileLoginResponse {
  token: string;
  user: MobileUser;
  requiresOnboarding: boolean;
}

export interface MobileRegisterRequest {
  name: string;
  email: string;
  username: string;
  password: string;
}

export interface MobileRegisterResponse {
  ok: true;
  email: string;
  requiresVerification: true;
}

export interface MobileVerifyEmailRequest {
  email: string;
  otp: string;
}

export interface MobileOnboardingRequest {
  name: string;
  phone: string;
  gender: "MALE" | "FEMALE";
  campus: "GK" | "BOSSO";
  level: string;
  department: string;
  location: string;
  birthdayDay: number;
  birthdayMonth: number;
  photoBase64?: string;
  photoMimeType?: string;
  photoName?: string;
}

export interface MobileDashboard {
  user: MobileUser;
  unreadNotifications: number;
  attendance: {
    present: number;
    absent: number;
    excused: number;
    rate: number | null;
  };
  upcomingPrograms: MobileProgram[];
  announcements: MobileAnnouncement[];
  birthdays: {
    today: MobileBirthdayMember[];
    week: MobileBirthdayMember[];
  };
  notes: {
    receivedTotal: number;
    receivedUnread: number;
    todayTotal: number;
  };
}

export interface MobileProgram {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  scope: string;
  campusName: string | null;
  registered: boolean;
}

export interface MobileAnnouncement {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  createdAt: string;
  expiresAt: string | null;
  audience: string;
}

export interface MobileBirthdayMember {
  id: string;
  name: string;
  photoUrl: string | null;
  campusKey: string;
  campusName: string;
  academicLevel: string | null;
  birthdayLabel: string;
  familyName: string | null;
  unitNames: string[];
  occurrenceLabel?: string;
}

export interface MobileDirectoryMember {
  id: string;
  name: string;
  photoUrl: string | null;
  campusKey: string | null;
  campusName: string | null;
  department: string | null;
  academicLevel: string | null;
  familyName: string | null;
  unitNames: string[];
  tags: MobileTag[];
  isMainHouseExecutive: boolean;
  phone: string | null;
}

export interface MobileDirectoryResponse {
  members: MobileDirectoryMember[];
  total: number;
  page: number;
  pageCount: number;
}

export interface MobileNotification {
  id: string;
  title: string;
  body: string;
  category: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface MobileNotificationResponse {
  notifications: MobileNotification[];
  total: number;
  unread: number;
}

export interface MobileBirthdayNote {
  id: string;
  message: string;
  senderName: string | null;
  privacy: "PUBLIC" | "CELEBRANT_ONLY" | "ANONYMOUS";
  readAt: string | null;
  createdAt: string;
  expiresAt: string;
  recipientName?: string;
  recipientCampusKey?: string | null;
}

export interface MobileBirthdayNotesResponse {
  received: MobileBirthdayNote[];
  today: MobileBirthdayNote[];
  summary: { receivedTotal: number; receivedUnread: number; todayTotal: number };
}

export interface MobileNotificationPreferences {
  emailEnabled: boolean;
  inAppEnabled: boolean;
  pushEnabled: boolean;
  applicationUpdates: boolean;
  announcementUpdates: boolean;
  programUpdates: boolean;
  attendanceUpdates: boolean;
  serviceUpdates: boolean;
  birthdayUpdates: boolean;
}

export interface MobileAdminOverview {
  positions: MobileAdminPosition[];
  pendingUnitApplications: Array<{ id: string; memberName: string; unitName: string; createdAt: string }>;
  pendingFamilyApplications: Array<{ id: string; memberName: string; familyName: string; createdAt: string }>;
  upcomingAttendanceSessions: Array<{ id: string; title: string; status: string; windowStart: string; windowEnd: string }>;
}

export interface MobileApiError {
  error: string;
  message?: string;
}

export interface MobileScopeOption {
  id: string;
  name: string;
  detail?: string | null;
}

export interface MobileAdminAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  isPinned: boolean;
  scopeLabel: string;
  campusName: string | null;
  createdAt: string;
  expiresAt: string | null;
}

export interface MobileAdminAnnouncementOptions {
  audiences: string[];
  campuses: MobileScopeOption[];
  units: MobileScopeOption[];
  families: MobileScopeOption[];
  dcgGroups: MobileScopeOption[];
}

export interface MobileAdminAnnouncementsResponse {
  announcements: MobileAdminAnnouncement[];
  options: MobileAdminAnnouncementOptions;
}

export interface MobileAdminProgram {
  id: string;
  title: string;
  description: string | null;
  scope: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
  venue: string | null;
  campusName: string | null;
  scopeLabel: string;
  attendanceEnabled: boolean;
}

export interface MobileAdminProgramsResponse {
  programs: MobileAdminProgram[];
  options: {
    campuses: MobileScopeOption[];
    units: MobileScopeOption[];
    families: MobileScopeOption[];
    dcgGroups: MobileScopeOption[];
    scopes: string[];
  };
}

export interface MobileAdminAttendanceSession {
  id: string;
  title: string;
  status: string;
  windowStart: string;
  windowEnd: string;
  programId: string;
  programTitle: string;
  campusKey: string | null;
  checkIns: number;
  corrections: number;
  checkInUrl: string | null;
}

export interface MobileAdminAttendanceResponse {
  sessions: MobileAdminAttendanceSession[];
  programs: Array<{ id: string; title: string; startsAt: string; scope: string; campusName: string | null }>;
}

export interface MobileAdminSessionMember {
  id: string;
  name: string;
  photoUrl: string | null;
  level: string | null;
  department: string | null;
  status: string;
  checkedIn: boolean;
  markedVia: string | null;
}

export interface MobileAdminSessionDetail {
  session: MobileAdminAttendanceSession;
  members: MobileAdminSessionMember[];
}

export interface MobileAdminMember {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  gender: "MALE" | "FEMALE" | null;
  campusKey: string | null;
  campusName: string | null;
  academicLevel: string | null;
  department: string | null;
  status: string;
  unitNames: string[];
  familyName: string | null;
  tags: MobileTag[];
  photoUrl: string | null;
}

export interface MobileServiceCatalogItem {
  id: string;
  name: string;
  description: string | null;
  campusId: string;
  campusKey: string;
  campusName: string;
  unitName: string;
}

export interface MobileCertificate {
  id: string;
  title: string;
  certificateCode: string;
  completedAt: string;
  verifyUrl: string;
}
