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
    key: "website-worship",
    src: "/media/nifes/website/community-worship.webp",
    alt: "NIFES FUTMinna students worshipping together at a fellowship gathering.",
    caption: "Worship at a NIFES FUTMinna fellowship gathering.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-05",
    mediaType: "Photo",
    sourceUrl: "https://nifesfutminna.com.ng/gallery.html",
    width: 1080,
    height: 720,
    category: "Worship",
  },
  {
    key: "website-bible-study",
    src: "/media/nifes/website/bible-study.webp",
    alt: "NIFES FUTMinna students studying the Bible together in a small group.",
    caption: "Bible study together, from the NIFES FUTMinna website.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-05",
    mediaType: "Photo",
    sourceUrl: "https://nifesfutminna.com.ng/gallery.html",
    width: 715,
    height: 536,
    category: "Word",
  },
  {
    key: "website-community",
    src: "/media/nifes/website/community-gathering.webp",
    alt: "NIFES FUTMinna students and associates gathered outdoors for a fellowship event.",
    caption: "Community gathered on campus.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-05",
    mediaType: "Photo",
    sourceUrl: "https://nifesfutminna.com.ng/",
    width: 1280,
    height: 853,
    category: "Community",
  },
  {
    key: "website-life26",
    src: "/media/nifes/website/life26-conference.webp",
    alt: "NIFES FUTMinna students worshipping during the LIFE 2026 conference.",
    caption: "LIFE 2026 conference worship.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-05",
    mediaType: "Photo",
    sourceUrl: "https://nifesfutminna.com.ng/events.html",
    width: 1600,
    height: 1067,
    category: "Fellowship",
  },
  {
    key: "website-leadership",
    src: "/media/nifes/website/leadership-address.webp",
    alt: "A NIFES FUTMinna leader addressing students at a fellowship gathering.",
    caption: "Leadership address at a NIFES FUTMinna gathering.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-05",
    mediaType: "Photo",
    sourceUrl: "https://nifesfutminna.com.ng/gallery.html",
    width: 858,
    height: 1040,
    category: "Leadership",
  },
  {
    key: "website-prayer",
    src: "/media/nifes/website/prayer-meeting.webp",
    alt: "NIFES FUTMinna students praying together at a fellowship prayer meeting.",
    caption: "Prayer meeting, from the NIFES FUTMinna website.",
    credit: "NIFES FUTMinna",
    platform: "NIFES FUTMinna media",
    publishedAt: "2026-12-05",
    mediaType: "Photo",
    sourceUrl: "https://nifesfutminna.com.ng/gallery.html",
    width: 930,
    height: 1080,
    category: "Worship",
  },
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

export const HERO_PHOTO = byKey("website-worship");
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

export interface UnitPhoto {
  src: string;
  alt: string;
  credit: string;
  sourceUrl: string;
}

/** Unit group photographs published on the existing NIFES FUTMinna website. */
export const UNIT_PHOTOS: Record<string, UnitPhoto> = {
  Prayer: { src: "/media/nifes/units/prayer.webp", alt: "The NIFES FUTMinna Prayer Unit.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
  "Bible Study": { src: "/media/nifes/units/bible-study.webp", alt: "The NIFES FUTMinna Bible Study Unit.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
  Ushering: { src: "/media/nifes/units/ushering.webp", alt: "The NIFES FUTMinna Ushering Unit.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
  Technical: { src: "/media/nifes/units/technical.webp", alt: "The NIFES FUTMinna Technical Unit.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
  "Choir (The Lord's Habitation)": { src: "/media/nifes/units/choir.webp", alt: "The NIFES FUTMinna Choir, also known as The Lord's Habitation.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
  Press: { src: "/media/nifes/units/press.webp", alt: "The NIFES FUTMinna Press and Media Unit.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
  Evangelism: { src: "/media/nifes/units/evangelism.webp", alt: "The NIFES FUTMinna Evangelism Unit.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
  Drama: { src: "/media/nifes/units/drama.webp", alt: "The NIFES FUTMinna Drama Unit.", credit: "NIFES FUTMinna", sourceUrl: "https://nifesfutminna.com.ng/about.html" },
};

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
