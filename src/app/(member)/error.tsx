"use client";

import { RouteError } from "@/components/system/RouteError";

export default function MemberError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} homeHref="/dashboard" homeLabel="Back to dashboard" />;
}
