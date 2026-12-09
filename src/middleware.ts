import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ACTIVE_CAMPUS_COOKIE,
  CAMPUS_ROUTE_HEADER,
  CAMPUS_TOKEN_HEADER,
} from "@/lib/db/campus-constants";

/**
 * Host-aware routing for one deployment serving both hostnames (spec 4/10.4):
 *  - public host  nifesfutminna.com.ng  -> (public) experience
 *  - app host     app.nifesfutminna.com.ng -> (auth)/(member)/admin experience
 * On localhost/preview hosts, path prefix decides (no rewriting).
 *
 * Campus database routing is request-scoped. Middleware never trusts a campus
 * header supplied by the browser: it removes those headers, then derives the
 * campus from the route segment (super-admin campus workspace), the default
 * super-admin workspace, or the signed active-campus cookie. The database
 * layer verifies the signed token before selecting a Prisma client.
 */
const APP_HOST_SUFFIX = "app.";

function campusFromPath(pathname: string): "GK" | "BOSSO" | null {
  const match = /^\/(?:super-admin\/campuses|admin\/campus)\/([^/]+)/.exec(pathname);
  const value = match?.[1]?.toLowerCase();
  return value === "gk" ? "GK" : value === "bosso" ? "BOSSO" : null;
}

function pathnameOf(value: string): string {
  try {
    return new URL(value).pathname;
  } catch {
    return value;
  }
}

export function middleware(req: NextRequest) {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  const isAppHost = host.startsWith(APP_HOST_SUFFIX);
  const pathname = req.nextUrl.pathname;
  const referer = req.headers.get("referer") ?? "";
  const requestHeaders = new Headers(req.headers);

  requestHeaders.delete(CAMPUS_ROUTE_HEADER);
  requestHeaders.delete(CAMPUS_TOKEN_HEADER);

  if (!pathname.startsWith("/api/auth")) {
    const requestedCampus = req.nextUrl.searchParams.get("campus");
    const routeCampus =
      campusFromPath(pathname) ??
      campusFromPath(pathnameOf(referer)) ??
      (requestedCampus === "gk" ? "GK" : requestedCampus === "bosso" ? "BOSSO" : null);
    if (routeCampus) {
      requestHeaders.set(CAMPUS_ROUTE_HEADER, routeCampus);
    } else if (pathname.startsWith("/super-admin") || referer.includes("/super-admin")) {
      // Non-campus super-admin routes are system-wide. Individual pages that
      // aggregate both campuses use explicit clients; this default keeps
      // legacy campus-scoped pages on the first campus.
      requestHeaders.set(CAMPUS_ROUTE_HEADER, "GK");
    } else {
      const activeCampus = req.cookies.get(ACTIVE_CAMPUS_COOKIE)?.value;
      if (activeCampus) requestHeaders.set(CAMPUS_TOKEN_HEADER, activeCampus);
    }
  }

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
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
