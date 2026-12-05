import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Host-aware routing for one deployment serving both hostnames (spec 4/10.4):
 *  - public host  nifesfutminna.com.ng  -> (public) experience
 *  - app host     app.nifesfutminna.com.ng -> (auth)/(member)/admin experience
 * On localhost/preview hosts, path prefix decides (no rewriting).
 * Host-only cookies are used by Better Auth config; do not broaden domain.
 */
const APP_HOST_SUFFIX = "app.";

export function middleware(req: NextRequest) {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  const isAppHost = host.startsWith(APP_HOST_SUFFIX);

  if (isAppHost && req.nextUrl.pathname === "/") {
    // app root is the application landing/entry page (served at /app-entry via rewrite)
    return NextResponse.rewrite(new URL("/app-entry", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
