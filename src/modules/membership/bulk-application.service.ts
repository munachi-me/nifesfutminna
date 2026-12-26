import type { CampusKey } from "@/lib/db/campus-constants";
import { runWithCampus } from "@/lib/db/campus-context";
import type { Actor } from "@/lib/rbac/authorize";
import type { BulkDecisionFailure, BulkDecisionResult } from "@/lib/bulk-decision";
import { decideMembershipExit } from "@/modules/membership-exit/exit.service";
import { decideFamilyApplication, decideUnitApplication } from "./membership.service";

export type BulkApplicationKind = "unit" | "family" | "exit";
export type BulkApplicationDecision = "APPROVED" | "REJECTED" | "DECLINED";

/**
 * Applies application decisions one record at a time, scoped to the campus
 * recorded on each selection. One failed record never prevents the remaining
 * records from being decided, and the caller receives stable campus:record ids
 * for both successful and failed rows.
 */
export async function decideApplicationsBulk(params: {
  actor: Actor;
  kind: BulkApplicationKind;
  decision: BulkApplicationDecision;
  reason: string;
  records: Map<CampusKey, string[]>;
}): Promise<BulkDecisionResult> {
  if (params.records.size === 0) return { ok: false, reason: "EMPTY_SELECTION" };

  const succeeded: string[] = [];
  const failed: BulkDecisionFailure[] = [];

  for (const [campusKey, ids] of params.records) {
    await runWithCampus(campusKey, async () => {
      for (const id of ids) {
        const stableId = `${campusKey}:${id}`;
        try {
          const result = params.kind === "unit"
            ? await decideUnitApplication({
                actor: params.actor,
                applicationId: id,
                decision: params.decision === "APPROVED" ? "APPROVED" : "REJECTED",
                reason: params.reason,
              })
            : params.kind === "family"
              ? await decideFamilyApplication({
                  actor: params.actor,
                  applicationId: id,
                  decision: params.decision === "APPROVED" ? "APPROVED" : "REJECTED",
                  reason: params.reason,
                })
              : await decideMembershipExit({
                  actor: params.actor,
                  requestId: id,
                  decision: params.decision === "APPROVED" ? "APPROVED" : "DECLINED",
                  reason: params.reason,
                });
          if (result.ok) succeeded.push(stableId);
          else failed.push({ id: stableId, reason: result.reason ?? "DECISION_FAILED" });
        } catch {
          failed.push({ id: stableId, reason: "UNEXPECTED_ERROR" });
        }
      }
    });
  }

  return {
    ok: true,
    succeeded,
    failed,
    succeededCount: succeeded.length,
    failedCount: failed.length,
  };
}
