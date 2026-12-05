import type { MetadataRoute } from "next";
import { SITE } from "@/content/site";

const PUBLIC_ROUTES = [
  "",
  "/about",
  "/about/vision-mission",
  "/about/core-values",
  "/about/beliefs",
  "/about/philosophy",
  "/about/history",
  "/programs",
  "/campuses",
  "/campuses/gk",
  "/campuses/bosso",
  "/fellowship",
  "/fellowship/units",
  "/fellowship/families",
  "/fellowship/dcg",
  "/gallery",
  "/announcements",
  "/services",
  "/services/request",
  "/contact",
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url.replace(/\/$/, "");
  const now = new Date();

  return PUBLIC_ROUTES.map((route) => ({
    url: `${base}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/announcements" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route.startsWith("/about") ? 0.8 : 0.7,
  }));
}
