"use server";

import { redirect } from "next/navigation";
import { submitServiceRequest } from "@/modules/services/service-requests.service";
import { parseDateTimeInput } from "@/lib/datetime";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

export async function submitServiceRequestAction(form: FormData) {
  const eventRaw = value(form, "eventDateTime");
  const result = await submitServiceRequest({
    serviceName: value(form, "serviceName") || undefined,
    campusId: value(form, "campusId") || undefined,
    requesterName: value(form, "requesterName"),
    requesterEmail: value(form, "requesterEmail"),
    requesterPhone: value(form, "requesterPhone") || undefined,
    externalOrg: value(form, "externalOrg") || undefined,
    details: value(form, "details"),
    eventDateTime: parseDateTimeInput(eventRaw),
  });
  redirect(`/services/request?${result.ok ? `submitted=${result.requestId}` : `error=${result.reason}`}`);
}
