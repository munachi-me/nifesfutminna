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

    // Campus is a real route segment. This header keeps generated links and
    // server-action redirects inside the selected campus workspace.
    const campusRoute = /^\/super-admin\/campuses\/([^/]+)(\/.*)?$/.exec(pathname);
    if (campusRoute?.[1]) {
      const campus = campusRoute[1].toLowerCase();
      if (campus === "gk" || campus === "bosso") {
        const rest = (campusRoute[2] ?? "").split("/").filter(Boolean);
        if (rest.length === 0) {
          const url = req.nextUrl.clone();
          url.pathname = `/super-admin/campuses/${campus}/members`;
          return NextResponse.redirect(url);
        }
        requestHeaders.set("x-nifes-base-path", `/super-admin/campuses/${campus}`);
        return NextResponse.next({ request: { headers: requestHeaders } });
      }
    }

  } else if (pathname.startsWith("/admin") || (pathname.startsWith("/api") && referer.includes("/admin"))) {
    requestHeaders.set("x-nifes-workspace", "ordinary");
    const campusRoute = /^\/admin\/campus\/([^/]+)(\/.*)?$/.exec(pathname);
    if (campusRoute?.[1]) {
      const campus = campusRoute[1].toLowerCase();
      if (campus === "gk" || campus === "bosso") {
        requestHeaders.set("x-nifes-base-path", `/admin/campus/${campus}`);
      }
    }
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
