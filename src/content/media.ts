export type FellowshipPhoto = {
  key: string;
  src: string;
  alt: string;
  caption: string;
  credit: string;
  platform: "Facebook" | "Instagram" | "YouTube";
  publishedAt: string;
  mediaType: "Photo" | "Video still" | "Video thumbnail";
  sourceUrl: string;
  width: number;
  height: number;
  campus?: "GK" | "BOSSO";
  category: "Worship" | "Word" | "Community" | "Leadership" | "Outreach" | "Fellowship";
};

/**
 * Public media selected from NIFES FUTMinna's official channels. Each entry
 * records the source post or video and the publication date that was checked
 * on the source page. The chapter should confirm long-term reuse permission
 * before treating these as an archival media library.
 */
export const PHOTOS: FellowshipPhoto[] = [
  {
    key: "worship",
    src: "/media/nifes/celebration-crowd.jpg",
    alt: "NIFES FUTMinna students celebrating together during a recent worship service.",
    caption: "Celebration service, December 2026.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-12-03",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=RE17Siu0MXw",
    width: 1280,
    height: 720,
    category: "Worship",
  },
  {
    key: "praise",
    src: "/media/nifes/praise-worship.jpg",
    alt: "A student standing in worship during a NIFES FUTMinna service.",
    caption: "A people that worship.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-12-03",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=AMBrf3tx_iA",
    width: 450,
    height: 720,
    category: "Worship",
  },
  {
    key: "word",
    src: "/media/nifes/mission-week.jpg",
    alt: "A speaker at a NIFES FUTMinna mission week service, with leaders standing behind.",
    caption: "Mission Week with Chapel of Grace, November 2026.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-11-30",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=B6IvNn07m48",
    width: 1280,
    height: 720,
    category: "Word",
  },
  {
    key: "community",
    src: "/media/nifes/community-associates.jpg",
    alt: "NIFES FUTMinna members and associates gathered on the steps after Associates Day on Campus.",
    caption: "Associates Day on Campus, June 2026.",
    credit: "NIFES FUTMinna",
    platform: "Facebook",
    publishedAt: "2026-06-03",
    mediaType: "Video still",
    sourceUrl: "https://www.facebook.com/nifesfutminna/posts/1478748194265326",
    width: 1000,
    height: 563,
    category: "Community",
  },
  {
    key: "gk",
    src: "/media/nifes/campus-gk-gate.jpg",
    alt: "A NIFES FUTMinna member at the main gate of the Gidan Kwano campus.",
    caption: "Gidan Kwano campus, June 2026.",
    credit: "NIFES FUTMinna",
    platform: "Facebook",
    publishedAt: "2026-06-03",
    mediaType: "Video still",
    sourceUrl: "https://www.facebook.com/nifesfutminna/posts/1478748020932010",
    width: 1000,
    height: 563,
    campus: "GK",
    category: "Fellowship",
  },
  {
    key: "celebration",
    src: "/media/nifes/celebration-service.jpg",
    alt: "Students worshipping at a NIFES FUTMinna celebration service.",
    caption: "Celebration service, May 2026.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-05-26",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=kp4dZo0ZBMc",
    width: 1280,
    height: 720,
    category: "Worship",
  },
  {
    key: "bosso",
    src: "/media/nifes/campus-bosso.jpg",
    alt: "Students seated during a NIFES FUTMinna fellowship retreat at the Bosso house.",
    caption: "Fellowship retreat, Bosso house, March 2026.",
    credit: "NIFES FUTMinna",
    platform: "Facebook",
    publishedAt: "2026-03-01",
    mediaType: "Photo",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/pictorial-excerpts-fellowship-retreat-day-two-bosso-house/1397180845755395",
    width: 1600,
    height: 1600,
    campus: "BOSSO",
    category: "Fellowship",
  },
  {
    key: "fellowship",
    src: "/media/nifes/gallery-fellowship.jpg",
    alt: "Students seated together during a singles weekend at the NIFES FUTMinna Bosso house.",
    caption: "Singles weekend, Bosso house, February 2026.",
    credit: "NIFES FUTMinna",
    platform: "Facebook",
    publishedAt: "2026-02-14",
    mediaType: "Photo",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/pictorial-excerpts-singles-weekend-day-one-bosso-house/1384599860346827",
    width: 1200,
    height: 1200,
    campus: "BOSSO",
    category: "Fellowship",
  },
  {
    key: "bible-study",
    src: "/media/nifes/gallery-bible-study.jpg",
    alt: "A Bible study teacher speaking to students at the NIFES FUTMinna GK campus.",
    caption: "Bible study, GK campus, February 2026.",
    credit: "NIFES FUTMinna",
    platform: "Facebook",
    publishedAt: "2026-02-05",
    mediaType: "Photo",
    sourceUrl: "https://www.facebook.com/nifesfutminna/posts/bible-study-pictorial-excerpts-gk-campus/1376445437828936",
    width: 1200,
    height: 886,
    campus: "GK",
    category: "Word",
  },
  {
    key: "leadership",
    src: "/media/nifes/gallery-leadership.jpg",
    alt: "Outgoing and incoming NIFES FUTMinna executives at a handover service.",
    caption: "Handover to the 2025/2026 executive, August 2025.",
    credit: "NIFES FUTMinna",
    platform: "Facebook",
    publishedAt: "2025-08-25",
    mediaType: "Photo",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/handover-and-presentation-of-file-to-the-new-set-of-executive-20252026-ministeri/1238809878259160",
    width: 1200,
    height: 1600,
    category: "Leadership",
  },
  {
    key: "outreach",
    src: "/media/nifes/gallery-outreach.jpg",
    alt: "A NIFES FUTMinna member during the LIFE 2025 campus evangelism outreach.",
    caption: "LIFE 2025 evangelism feedback, August 2025.",
    credit: "NIFES FUTMinna",
    platform: "Facebook",
    publishedAt: "2025-08-11",
    mediaType: "Video thumbnail",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/videos/life-2025-day-1-evangelism-feedback-jesus-is-still-interested-in-the-lost-souls-/4188866094770078",
    width: 544,
    height: 1168,
    category: "Outreach",
  },
];

const byKey = (key: string) => PHOTOS.find((photo) => photo.key === key)!;

export const HERO_PHOTO = byKey("worship");
export const AUTH_PHOTO = byKey("community");
export const CAMPUS_PHOTOS = {
  GK: byKey("gk"),
  BOSSO: byKey("bosso"),
} as const;

export const FEATURED_VIDEOS = [
  {
    id: "B6IvNn07m48",
    title: "Mission Week with Chapel of Grace",
    description: "Highlights from a week of mission, teaching and campus witness.",
    publishedAt: "2026-11-30",
    thumbnail: "/media/nifes/mission-week.jpg",
    href: "https://www.youtube.com/watch?v=B6IvNn07m48",
    embed: "https://www.youtube-nocookie.com/embed/B6IvNn07m48",
  },
  {
    id: "kp4dZo0ZBMc",
    title: "Praise tornado",
    description: "The happiest people on campus, lifting one voice.",
    publishedAt: "2026-05-26",
    thumbnail: "/media/nifes/celebration-service.jpg",
    href: "https://www.youtube.com/watch?v=kp4dZo0ZBMc",
    embed: "https://www.youtube-nocookie.com/embed/kp4dZo0ZBMc",
  },
  {
    id: "AMBrf3tx_iA",
    title: "We are a people that worship",
    description: "A short glimpse of worship at NIFES FUTMinna.",
    publishedAt: "2026-12-03",
    thumbnail: "/media/nifes/praise-worship.jpg",
    href: "https://www.youtube.com/watch?v=AMBrf3tx_iA",
    embed: "https://www.youtube-nocookie.com/embed/AMBrf3tx_iA",
  },
] as const;
