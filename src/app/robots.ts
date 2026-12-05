import type { MetadataRoute } from "next";
import { SITE } from "@/content/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/api",
          "/dashboard",
          "/attendance",
          "/notifications",
          "/profile",
          "/settings",
          "/units",
          "/families",
          "/dcg",
          "/files",
          "/app-entry",
          "/offline",
        ],
      },
    ],
    sitemap: `${SITE.url.replace(/\/$/, "")}/sitemap.xml`,
    host: SITE.url,
  };
}
