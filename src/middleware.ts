import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ACTIVE_CAMPUS_COOKIE,
  CAMPUS_CONTEXT_HEADER,
  CAMPUS_ROUTE_HEADER,
  CAMPUS_TOKEN_HEADER,
} from "@/lib/db/campus-constants";
import { isSuperAdminGlobalPath } from "@/lib/super-admin/context-routes";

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
  const match = /^\/(?:super-admin\/campuses|admin\/campuses?|campuses?)\/([^/]+)/.exec(pathname);
  const value = match?.[1]?.toLowerCase();
  return value === "gk" ? "GK" : value === "bosso" ? "BOSSO" : null;
}

/** Maps legacy singular campus workspaces to their canonical plural paths. */
function legacyCampusPath(pathname: string): string | null {
  const admin = /^\/admin\/campus\/([^/]+)(\/.*)?$/.exec(pathname);
  if (admin?.[1]) {
    const key = admin[1].toLowerCase();
    if (key === "gk" || key === "bosso") return `/admin/campuses/${key}${admin[2] ?? ""}`;
  }
  const superAdmin = /^\/super-admin\/campus\/([^/]+)(\/.*)?$/.exec(pathname);
  if (superAdmin?.[1]) {
    const key = superAdmin[1].toLowerCase();
    if (key === "gk" || key === "bosso") return `/super-admin/campuses/${key}${superAdmin[2] ?? ""}`;
  }
  const campusForums = /^\/(admin|super-admin)\/campuses\/([^/]+)\/forums(\/.*)?$/.exec(pathname);
  if (campusForums?.[2]) {
    const key = campusForums[2].toLowerCase();
    if (key === "gk" || key === "bosso") {
      return `/${campusForums[1]}/campuses/${key}/forum-promotion${campusForums[3] ?? ""}`;
    }
  }
  const publicCampus = /^\/campus\/([^/]+)(\/.*)?$/.exec(pathname);
  if (publicCampus?.[1]) {
    const key = publicCampus[1].toLowerCase();
    if (key === "gk" || key === "bosso") {
      return publicCampus[2]
        ? `/admin/campuses/${key}${publicCampus[2]}`
        : `/campuses/${key}`;
    }
  }
  return null;
}

/** Campus identifiers are lowercase in every canonical URL. */
function canonicalCampusPath(pathname: string): string | null {
  const match = /^\/(admin\/campuses|super-admin\/campuses|campuses|campus|admin\/campus)\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!match) return null;
  const key = match[2];
  if (!key) return null;
  const lower = key.toLowerCase();
  if ((lower !== "gk" && lower !== "bosso") || key === lower) return null;
  return `/${match[1]}/${lower}${match[3] ?? ""}`;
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
  const legacyPath = legacyCampusPath(pathname);
  if (legacyPath) {
    const url = req.nextUrl.clone();
    url.pathname = legacyPath;
    return NextResponse.redirect(url, 308);
  }
  const canonicalPath = canonicalCampusPath(pathname);
  if (canonicalPath) {
    const url = req.nextUrl.clone();
    url.pathname = canonicalPath;
    return NextResponse.redirect(url, 308);
  }
  const referer = req.headers.get("referer") ?? "";
  const requestHeaders = new Headers(req.headers);

  requestHeaders.delete(CAMPUS_ROUTE_HEADER);
  requestHeaders.delete(CAMPUS_TOKEN_HEADER);
  requestHeaders.delete(CAMPUS_CONTEXT_HEADER);

  if (!pathname.startsWith("/api/auth")) {
    const globalSuperAdminRoute =
      isSuperAdminGlobalPath(pathname) ||
      (pathname.startsWith("/api") && isSuperAdminGlobalPath(pathnameOf(referer)));
    const requestedCampus = req.nextUrl.searchParams.get("campus");
    const routeCampus = globalSuperAdminRoute
      ? null
      : campusFromPath(pathname) ??
        campusFromPath(pathnameOf(referer)) ??
        (requestedCampus === "gk" ? "GK" : requestedCampus === "bosso" ? "BOSSO" : null);
    if (routeCampus) {
      requestHeaders.set(CAMPUS_ROUTE_HEADER, routeCampus);
      requestHeaders.set(CAMPUS_CONTEXT_HEADER, routeCampus);
    } else if (pathname.startsWith("/super-admin") || referer.includes("/super-admin")) {
      // Non-campus super-admin routes are All Campuses by default. The legacy
      // routed Prisma client still needs a safe default for old pages, but the
      // explicit context header stays absent so new pages do not mistake All
      // Campuses for GK.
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
        requestHeaders.set("x-nifes-base-path", `/super-admin/campuses/${campus}`);
        return NextResponse.next({ request: { headers: requestHeaders } });
      }
    }
  } else if (pathname.startsWith("/admin") || (pathname.startsWith("/api") && referer.includes("/admin"))) {
    requestHeaders.set("x-nifes-workspace", "ordinary");
    const campusRoute = /^\/admin\/campuses?\/([^/]+)(\/.*)?$/.exec(pathname);
    if (campusRoute?.[1]) {
      const campus = campusRoute[1].toLowerCase();
      if (campus === "gk" || campus === "bosso") {
        requestHeaders.set("x-nifes-base-path", `/admin/campuses/${campus}`);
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
