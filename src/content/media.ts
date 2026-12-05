export type FellowshipPhoto = {
  key: string;
  src: string;
  alt: string;
  caption: string;
  credit: string;
  platform: "Facebook" | "Instagram" | "YouTube" | "NIFES FUTMinna media";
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
    key: "hero-worship",
    src: "/media/nifes/hero-worship.jpg",
    alt: "NIFES FUTMinna students gathered for worship at a fellowship service.",
    caption: "Worship at a NIFES FUTMinna fellowship service, 2026.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-03",
    mediaType: "Photo",
    sourceUrl: "https://www.nifesfutminna.com.ng/gallery",
    width: 1512,
    height: 2016,
    category: "Worship",
  },
  {
    key: "gallery-community",
    src: "/media/nifes/gallery-community.jpg",
    alt: "A NIFES FUTMinna member sharing during a fellowship meeting.",
    caption: "Community life at NIFES FUTMinna, 2026.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-03",
    mediaType: "Photo",
    sourceUrl: "https://www.nifesfutminna.com.ng/gallery",
    width: 1200,
    height: 1600,
    category: "Community",
  },
  {
    key: "gallery-worship",
    src: "/media/nifes/gallery-worship.jpg",
    alt: "A musician serving during a NIFES FUTMinna worship service.",
    caption: "Serving in worship at NIFES FUTMinna, 2026.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-03",
    mediaType: "Photo",
    sourceUrl: "https://www.nifesfutminna.com.ng/gallery",
    width: 1080,
    height: 1920,
    category: "Worship",
  },
  {
    key: "gallery-word",
    src: "/media/nifes/gallery-word.jpg",
    alt: "A NIFES FUTMinna leader speaking at a fellowship service.",
    caption: "The Word shared at NIFES FUTMinna, 2026.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-03",
    mediaType: "Photo",
    sourceUrl: "https://www.nifesfutminna.com.ng/gallery",
    width: 756,
    height: 1008,
    category: "Word",
  },
  {
    key: "celebration",
    src: "/media/nifes/celebration-crowd.jpg",
    alt: "NIFES FUTMinna students celebrating together during a recent worship service.",
    caption: "Happiest people on campus, December 2026.",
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
    key: "leadership",
    src: "/media/nifes/gallery-leadership.jpg",
    alt: "A NIFES FUTMinna leader speaking at the Times of Greater Glory theme unveiling.",
    caption: "Times of Greater Glory theme unveiling, GK Campus, November 2026.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-11-30",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=UDnmJ1YuX7c",
    width: 1280,
    height: 720,
    campus: "GK",
    category: "Leadership",
  },
  {
    key: "bible-study",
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
    key: "fellowship",
    src: "/media/nifes/gallery-fellowship.jpg",
    alt: "NIFES FUTMinna students gathered outdoors during the LIFE 2026 outreach.",
    caption: "LIFE 2026, June 2026.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-06-22",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=yK4H8vf01o8",
    width: 1280,
    height: 720,
    category: "Fellowship",
  },
  {
    key: "outreach",
    src: "/media/nifes/gallery-outreach.jpg",
    alt: "NIFES FUTMinna members speaking with people during the LIFE 2026 street outreach.",
    caption: "LIFE 2026 street outreach, July 2026.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-06-30",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=U-O4wCY3ZC0",
    width: 1280,
    height: 720,
    category: "Outreach",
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
    width: 1920,
    height: 1080,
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
    width: 1280,
    height: 720,
    campus: "GK",
    category: "Fellowship",
  },
  {
    key: "praise",
    src: "/media/nifes/celebration-service.jpg",
    alt: "Students worshipping at a NIFES FUTMinna celebration service.",
    caption: "Celebration service praise, May 2026.",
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
    key: "worship",
    src: "/media/nifes/worship-service.jpg",
    alt: "NIFES FUTMinna students worshipping during a fellowship service.",
    caption: "The radical praise session, May 2026.",
    credit: "NIFES FUTMinna",
    platform: "YouTube",
    publishedAt: "2026-05-26",
    mediaType: "Video thumbnail",
    sourceUrl: "https://www.youtube.com/watch?v=L5hbnOGhZGI",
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
];

const byKey = (key: string) => PHOTOS.find((photo) => photo.key === key)!;

export const HERO_PHOTO = byKey("worship");
export const AUTH_PHOTO = byKey("hero-worship");

/**
 * Authentic NIFES FUTMinna photography for the authentication experience.
 * Portrait-orientation originals are preferred because the auth panel is tall.
 */
export const AUTH_PHOTOS = {
  login: byKey("hero-worship"),
  register: byKey("gallery-community"),
  admin: byKey("gallery-word"),
  super: byKey("gallery-worship"),
} as const;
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
    id: "RE17Siu0MXw",
    title: "Happiest people on campus",
    description: "A recent glimpse of celebration and worship at NIFES FUTMinna.",
    publishedAt: "2026-12-03",
    thumbnail: "/media/nifes/celebration-crowd.jpg",
    href: "https://www.youtube.com/watch?v=RE17Siu0MXw",
    embed: "https://www.youtube-nocookie.com/embed/RE17Siu0MXw",
  },
  {
    id: "L5hbnOGhZGI",
    title: "The radical praise session",
    description: "Students lifting one voice in worship at NIFES FUTMinna.",
    publishedAt: "2026-05-26",
    thumbnail: "/media/nifes/worship-service.jpg",
    href: "https://www.youtube.com/watch?v=L5hbnOGhZGI",
    embed: "https://www.youtube-nocookie.com/embed/L5hbnOGhZGI",
  },
] as const;
