"use client";

import { RouteError } from "@/components/system/RouteError";

export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} variant="public" homeHref="/" homeLabel="Back to homepage" />;
}
