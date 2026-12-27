import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["sharp"],
  // Birthday flyer templates and Poppins fonts are read from disk at render time,
  // so they must be bundled into every serverless function that can render a flyer.
  outputFileTracingIncludes: { "/**": ["./assets/birthday-templates/**/*"] },
  experimental: {
    // Registration and profile-photo Server Actions accept images up to 5 MB.
    // Vercel Functions cap request bodies at 4.5 MB, so production uploads must
    // stay below that cap or bypass the function with direct Cloudinary uploads.
    serverActions: { bodySizeLimit: "6mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com" }],
  },
  async redirects() {
    return [
      ...["/about/vision-mission", "/about/core-values", "/about/beliefs", "/about/philosophy", "/about/history"].map(
        (source) => ({ source, destination: "/about", permanent: true }),
      ),
      // Legacy campus workspaces used singular "campus". The canonical
      // structures are /admin/campuses/* and /super-admin/campuses/*.
      // Old public/admin aliases.
      { source: "/prayer", destination: "/prayer-request", permanent: true },
      { source: "/forums", destination: "/fellowship/families", permanent: true },
      { source: "/admin/cohorts", destination: "/admin/forum-promotion", permanent: true },
      { source: "/admin/forums", destination: "/admin/forum-promotion", permanent: true },
      { source: "/super-admin/forums", destination: "/super-admin/forum-promotion", permanent: true },
      { source: "/admin/super-login", destination: "/super-admin/login", permanent: true },
      { source: "/admin/system", destination: "/admin", permanent: true },
      { source: "/admin/system/:path*", destination: "/admin", permanent: true },
      { source: "/admin/deleted-accounts", destination: "/admin", permanent: true },
      { source: "/member/:memberId", destination: "/directory/:memberId", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
