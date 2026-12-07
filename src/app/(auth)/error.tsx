"use client";

import { RouteError } from "@/components/system/RouteError";

export default function AuthError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} variant="public" homeHref="/login" homeLabel="Back to sign in" />;
}
