import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth/auth";

let handlers: ReturnType<typeof toNextJsHandler> | undefined;

function getHandlers() {
  if (!handlers) handlers = toNextJsHandler(auth.handler);
  return handlers;
}

export async function GET(request: Request) {
  return getHandlers().GET(request);
}

export async function POST(request: Request) {
  return getHandlers().POST(request);
}
