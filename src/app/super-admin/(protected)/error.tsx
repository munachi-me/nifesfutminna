"use client";

import { RouteError } from "@/components/system/RouteError";

export default function SuperAdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} homeHref="/super-admin" homeLabel="Back to control centre" />;
}
