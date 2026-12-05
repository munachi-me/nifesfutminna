export type FellowshipPhoto = {
  key: string;
  src: string;
  alt: string;
  caption: string;
  credit: string;
  sourceUrl: string;
  width: number;
  height: number;
  campus?: "GK" | "BOSSO";
  category: "Worship" | "Word" | "Community" | "Leadership" | "Outreach" | "Fellowship";
};

/**
 * Public photos downloaded from NIFES FUTMinna's official Facebook page for
 * this redesign. The source post is linked beside each image. The chapter
 * should confirm long-term reuse permission before treating these as an
 * archival media library.
 */
export const PHOTOS: FellowshipPhoto[] = [
  {
    key: "worship",
    src: "/media/nifes/hero-worship.jpg",
    alt: "The Lord's Habitation choir leading worship at a NIFES FUTMinna celebration service.",
    caption: "The Lord's Habitation leads the fellowship in worship.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/celebration-service-tlh-ministration-nifes-futminnamuchtobepossessed-celebration/1084321447041338",
    width: 1512,
    height: 2016,
    category: "Worship",
  },
  {
    key: "gk",
    src: "/media/nifes/campus-gk.jpg",
    alt: "A speaker teaching during a NIFES FUTMinna celebration service at the GK campus.",
    caption: "A word session at the Gidan Kwano campus.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/nifes-futminna-celebration-service-pictorial-excerpts-gk-campus/1268603221946492",
    width: 1600,
    height: 1066,
    campus: "GK",
    category: "Word",
  },
  {
    key: "bosso",
    src: "/media/nifes/campus-bosso.jpg",
    alt: "Students gathered for a NIFES FUTMinna fellowship retreat at the Bosso campus.",
    caption: "Fellowship retreat, Bosso house.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/pictorial-excerpts-fellowship-retreat-day-two-bosso-house/1397180845755395",
    width: 1600,
    height: 1600,
    campus: "BOSSO",
    category: "Fellowship",
  },
  {
    key: "bible-study",
    src: "/media/nifes/gallery-bible-study.jpg",
    alt: "A Bible study teacher speaking to students at the NIFES FUTMinna GK campus.",
    caption: "Bible study, GK campus.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/bible-study-pictorial-excerpts-gk-campus/1376445437828936",
    width: 1200,
    height: 886,
    campus: "GK",
    category: "Word",
  },
  {
    key: "community",
    src: "/media/nifes/gallery-community.jpg",
    alt: "NIFES FUTMinna students greeting one another after a celebration service.",
    caption: "The room after service: greetings, laughter and family.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/nifes-celebration-service-it-sendforth-pictorial-excerpts-message-session-zonal-/1161717355968413",
    width: 1200,
    height: 1600,
    category: "Community",
  },
  {
    key: "leadership",
    src: "/media/nifes/gallery-leadership.jpg",
    alt: "Outgoing and incoming NIFES FUTMinna executives at a handover service.",
    caption: "Handover to the 2025/2026 executive.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/handover-and-presentation-of-file-to-the-new-set-of-executive-20252026-ministeri/1238809878259160",
    width: 1200,
    height: 1600,
    category: "Leadership",
  },
  {
    key: "praise",
    src: "/media/nifes/gallery-worship.jpg",
    alt: "A musician serving on the technical and worship team at a NIFES FUTMinna gathering.",
    caption: "Serving the sound, behind the sound.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/videos/when-praise-goes-up-life25-praise-excerpts-nifes-life25-viral-reels/1017345067005594",
    width: 1080,
    height: 1920,
    category: "Worship",
  },
  {
    key: "fellowship",
    src: "/media/nifes/gallery-fellowship.jpg",
    alt: "Students seated together during a singles weekend at the NIFES FUTMinna Bosso house.",
    caption: "Singles weekend, Bosso house.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/pictorial-excerpts-singles-weekend-day-one-bosso-house/1384599860346827",
    width: 1200,
    height: 1200,
    campus: "BOSSO",
    category: "Fellowship",
  },
  {
    key: "outreach",
    src: "/media/nifes/gallery-outreach.jpg",
    alt: "A NIFES FUTMinna member during the LIFE 2025 campus evangelism outreach.",
    caption: "LIFE 2025 evangelism feedback.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/videos/life-2025-day-1-evangelism-feedback-jesus-is-still-interested-in-the-lost-souls-/4188866094770078",
    width: 544,
    height: 1168,
    category: "Outreach",
  },
  {
    key: "word",
    src: "/media/nifes/gallery-word.jpg",
    alt: "A minister speaking at a NIFES FUTMinna celebration service.",
    caption: "A word in season.",
    credit: "NIFES FUTMinna",
    sourceUrl:
      "https://www.facebook.com/nifesfutminna/posts/celebration-service-reverend-jonathan-nifes-futminna-pictorial-excepts/1108189937987822",
    width: 756,
    height: 1008,
    category: "Word",
  },
];

export const HERO_PHOTO = PHOTOS[0]!;
export const CAMPUS_PHOTOS = {
  GK: PHOTOS[1]!,
  BOSSO: PHOTOS[2]!,
} as const;

export const FEATURED_VIDEOS = [
  {
    id: "B6IvNn07m48",
    title: "Mission Week with Chapel of Grace",
    description: "Highlights from a week of mission, teaching and campus witness.",
    thumbnail: "https://i.ytimg.com/vi/B6IvNn07m48/hqdefault.jpg",
    href: "https://www.youtube.com/watch?v=B6IvNn07m48",
    embed: "https://www.youtube-nocookie.com/embed/B6IvNn07m48",
  },
  {
    id: "kp4dZo0ZBMc",
    title: "Praise tornado",
    description: "The happiest people on campus, lifting one voice.",
    thumbnail: "https://i.ytimg.com/vi/kp4dZo0ZBMc/hqdefault.jpg",
    href: "https://www.youtube.com/watch?v=kp4dZo0ZBMc",
    embed: "https://www.youtube-nocookie.com/embed/kp4dZo0ZBMc",
  },
  {
    id: "AMBrf3tx_iA",
    title: "We are a people that worship",
    description: "A short glimpse of worship at NIFES FUTMinna.",
    thumbnail: "https://i.ytimg.com/vi/AMBrf3tx_iA/hqdefault.jpg",
    href: "https://www.youtube.com/watch?v=AMBrf3tx_iA",
    embed: "https://www.youtube-nocookie.com/embed/AMBrf3tx_iA",
  },
] as const;

export const SOCIAL_POSTS = [
  {
    platform: "YouTube",
    label: "Mission Week with Chapel of Grace",
    href: "https://www.youtube.com/watch?v=B6IvNn07m48",
  },
  {
    platform: "Spotify",
    label: "Messages and teaching",
    href: "https://open.spotify.com/show/0bRcfd9N6wG315jKBrO0z",
  },
  {
    platform: "Audiomack",
    label: "Audio messages",
    href: "https://audiomack.com/NIFESFUTMINNA",
  },
  {
    platform: "Instagram",
    label: "Follow the fellowship",
    href: "https://instagram.com/nifesfutminna",
  },
  {
    platform: "Facebook",
    label: "Celebration service pictorials",
    href: "https://facebook.com/nifesfutminna",
  },
] as const;
