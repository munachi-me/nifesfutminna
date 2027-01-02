import type {
  MobileAdminAnnouncement,
  MobileAdminAnnouncementOptions,
  MobileAdminAnnouncementsResponse,
  MobileAdminAttendanceResponse,
  MobileAdminAttendanceSession,
  MobileAdminMember,
  MobileAdminOverview,
  MobileAdminProgram,
  MobileAdminProgramsResponse,
  MobileAdminSessionDetail,
  MobileAdminSessionMember,
  MobileCertificate,
  MobileScopeOption,
  MobileServiceCatalogItem,
  MobileAnnouncement,
  MobileBirthdayMember,
  MobileBirthdayNote,
  MobileBirthdayNotesResponse,
  MobileDashboard,
  MobileDirectoryMember,
  MobileDirectoryResponse,
  MobileLoginResponse,
  MobileNotification,
  MobileNotificationPreferences,
  MobileNotificationResponse,
  MobileProgram,
  MobileUser,
} from "@nifes/contracts";

export type {
  MobileAdminAnnouncement,
  MobileAdminAnnouncementOptions,
  MobileAdminAnnouncementsResponse,
  MobileAdminAttendanceResponse,
  MobileAdminAttendanceSession,
  MobileAdminMember,
  MobileAdminOverview,
  MobileAdminProgram,
  MobileAdminProgramsResponse,
  MobileAdminSessionDetail,
  MobileAdminSessionMember,
  MobileCertificate,
  MobileScopeOption,
  MobileServiceCatalogItem,
  MobileAnnouncement,
  MobileBirthdayMember,
  MobileBirthdayNote,
  MobileBirthdayNotesResponse,
  MobileDashboard,
  MobileDirectoryMember,
  MobileDirectoryResponse,
  MobileLoginResponse,
  MobileNotification,
  MobileNotificationPreferences,
  MobileNotificationResponse,
  MobileProgram,
  MobileUser,
};

export interface CommunityUnit {
  id: string;
  name: string;
  alias: string | null;
  headDesignation: string;
  description: string | null;
  memberCount: number;
  membershipStatus: "ACTIVE" | "PENDING" | null;
  role: "MEMBER" | "EXECUTIVE" | "HEAD" | null;
  pendingApplicationId: string | null;
}

export interface CommunityFamily {
  id: string;
  name: string;
  isPlaceholder: boolean;
  level: string;
  headName: string | null;
  memberCount: number;
  membershipStatus: "ACTIVE" | "PENDING" | null;
  role: "MEMBER" | "EXECUTIVE" | "HEAD" | null;
  pendingApplicationId: string | null;
  fybCord: boolean;
}

export interface CommunityDcg {
  id: string;
  name: string;
  locationName: string | null;
  description: string | null;
  memberCount: number;
  membershipStatus: "ACTIVE" | "PENDING" | null;
}

export interface CommunityResponse {
  user: MobileUser;
  units: CommunityUnit[];
  families: CommunityFamily[];
  dcgGroups: CommunityDcg[];
}

export interface BirthdayView {
  ownName: string;
  ownBirthday: string | null;
  ownBirthdayLabel: string | null;
  ownIsToday: boolean;
  today: MobileBirthdayMember[];
  week: MobileBirthdayMember[];
  month: MobileBirthdayMember[];
  scopeLabel: string;
}

export interface AttendanceResponse {
  kpi: { present: number; absent: number; excused: number; rate: number | null };
  history: Array<{ id: string; title: string; date: string; status: "PRESENT" | "ABSENT" | "EXCUSED"; markedVia: string }>;
}
