import { cookies } from "next/headers";
import { toNextJsHandler } from "better-auth/next-js";
import { bossoAuth, gkAuth } from "@/lib/auth/auth";
import { gkPrisma, bossoPrisma } from "@/lib/db/client";
import { runWithCampus, verifyActiveCampusToken } from "@/lib/db/campus-context";
import { ACTIVE_CAMPUS_COOKIE, normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";

const gk = toNextJsHandler(gkAuth.handler);
const bosso = toNextJsHandler(bossoAuth.handler);

type AuthBody = Record<string, unknown>;

async function bodyOf(request: Request): Promise<{ text: string; json: AuthBody }> {
  const text = await request.clone().text();
  if (!text) return { text, json: {} };
  try {
    const parsed = JSON.parse(text);
    return { text, json: parsed && typeof parsed === "object" ? (parsed as AuthBody) : {} };
  } catch {
    return { text, json: {} };
  }
}

function withBody(request: Request, text: string): Request {
  if (request.method === "GET" || request.method === "HEAD" || !text) return request;
  return new Request(request.url, { method: request.method, headers: request.headers, body: text });
}

async function activeCampusFromCookie(): Promise<CampusKey | null> {
  const token = (await cookies()).get(ACTIVE_CAMPUS_COOKIE)?.value;
  if (!token) return null;
  return verifyActiveCampusToken(token);
}

async function campusForEmail(email: string): Promise<CampusKey | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const [gkUser, bossoUser] = await Promise.all([
    gkPrisma.user.findUnique({
      where: { email: normalized },
      select: { id: true, campus: { select: { key: true } } },
    }),
    bossoPrisma.user.findUnique({
      where: { email: normalized },
      select: { id: true, campus: { select: { key: true } } },
    }),
  ]);
  const gkKey = normalizeCampusKey(gkUser?.campus?.key);
  const bossoKey = normalizeCampusKey(bossoUser?.campus?.key);
  if (gkUser && bossoUser && gkUser.id !== bossoUser.id) {
    return (await activeCampusFromCookie()) ?? gkKey ?? bossoKey;
  }
  return gkKey ?? bossoKey;
}
async function campusForId(campusId: string): Promise<CampusKey | null> {
  const [gkCampus, bossoCampus] = await Promise.all([
    gkPrisma.campus.findUnique({ where: { id: campusId }, select: { key: true } }),
    bossoPrisma.campus.findUnique({ where: { id: campusId }, select: { key: true } }),
  ]);
  return normalizeCampusKey(gkCampus?.key) ?? normalizeCampusKey(bossoCampus?.key);
}

function handlerFor(campus: CampusKey) {
  return campus === "GK" ? gk : bosso;
}

async function route(request: Request, body: AuthBody): Promise<Response> {
  const path = new URL(request.url).pathname;
  const email = typeof body.email === "string" ? body.email : "";
  const campusId = typeof body.campusId === "string" ? body.campusId : "";

  if (path.endsWith("/sign-up/email")) {
    const campus = campusId ? await campusForId(campusId) : null;
    if (!campus) {
      return Response.json(
        { message: "Select a valid campus before creating an account." },
        { status: 400 },
      );
    }
    const text = await request.clone().text();
    return runWithCampus(campus, () => handlerFor(campus).POST(withBody(request, text)));
  }

  if (path.endsWith("/sign-in/email") || path.endsWith("/request-password-reset") || path.includes("/email-otp/")) {
    const campus = (await campusForEmail(email)) ?? (await activeCampusFromCookie()) ?? "GK";
    const text = await request.clone().text();
    return runWithCampus(campus, () => handlerFor(campus).POST(withBody(request, text)));
  }

  if (path.endsWith("/reset-password")) {
    // A reset token is opaque. Try the campus encoded by the active cookie
    // first, then the other campus. This is an explicit credential lookup,
    // not a database failover.
    const active = (await activeCampusFromCookie()) ?? "GK";
    const order: CampusKey[] = active === "GK" ? ["GK", "BOSSO"] : ["BOSSO", "GK"];
    const text = await request.clone().text();
    let last: Response | null = null;
    for (const campus of order) {
      const response = await runWithCampus(campus, () => handlerFor(campus).POST(withBody(request, text)));
      if (response.ok) return response;
      last = response;
    }
    return last ?? Response.json({ message: "Password reset failed." }, { status: 400 });
  }

  if (path.endsWith("/sign-out")) {
    const campus = (await activeCampusFromCookie()) ?? "GK";
    const text = await request.clone().text();
    return runWithCampus(campus, () => handlerFor(campus).POST(withBody(request, text)));
  }

  const active = await activeCampusFromCookie();
  if (active) {
    const text = await request.clone().text();
    return runWithCampus(active, () => handlerFor(active).POST(withBody(request, text)));
  }

  // No campus cookie: try both. Only one database can hold the credential.
  const text = await request.clone().text();
  const first = await handlerFor("GK").POST(withBody(request, text));
  if (first.ok) return first;
  const second = await handlerFor("BOSSO").POST(withBody(request, text));
  return second.ok ? second : first;
}

export async function POST(request: Request): Promise<Response> {
  const { json } = await bodyOf(request);
  return route(request, json);
}

export async function GET(request: Request): Promise<Response> {
  const active = await activeCampusFromCookie();
  if (active) return runWithCampus(active, () => handlerFor(active).GET(request));

  const gkResponse = await handlerFor("GK").GET(request);
  if (!gkResponse.ok) return gkResponse;
  const gkBody = await gkResponse.clone().text();
  if (gkBody && gkBody !== "null" && gkBody !== "{}") return gkResponse;
  return handlerFor("BOSSO").GET(request);
}
