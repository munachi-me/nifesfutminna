import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Host-aware routing for one deployment serving both hostnames (spec 4/10.4):
 *  - public host  nifesfutminna.com.ng  -> (public) experience
 *  - app host     app.nifesfutminna.com.ng -> (auth)/(member)/admin experience
 * On localhost/preview hosts, path prefix decides (no rewriting).
 * Host-only cookies are used by Better Auth config; do not broaden domain.
 *
 * The workspace header tells shared server components which auth boundary owns
 * the request. This keeps /admin and /super-admin independent even when both
 * cookies are present in the same browser.
 */
const APP_HOST_SUFFIX = "app.";

export function middleware(req: NextRequest) {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  const isAppHost = host.startsWith(APP_HOST_SUFFIX);
  const pathname = req.nextUrl.pathname;
  const referer = req.headers.get("referer") ?? "";

  const requestHeaders = new Headers(req.headers);
  if (pathname.startsWith("/super-admin") || (pathname.startsWith("/api") && referer.includes("/super-admin"))) {
    requestHeaders.set("x-nifes-workspace", "super");
  } else if (pathname.startsWith("/admin") || (pathname.startsWith("/api") && referer.includes("/admin"))) {
    requestHeaders.set("x-nifes-workspace", "ordinary");
  }

  if (isAppHost && pathname === "/") {
    // app root is the application landing/entry page (served at /app-entry via rewrite)
    return NextResponse.rewrite(new URL("/app-entry", req.url), { request: { headers: requestHeaders } });
  }
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/", "/admin/:path*", "/super-admin/:path*", "/api/:path*"],
};
