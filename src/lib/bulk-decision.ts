export interface BulkDecisionFailure {
  id: string;
  reason: string;
}

export type BulkDecisionResult =
  | {
      ok: true;
      succeeded: string[];
      failed: BulkDecisionFailure[];
      succeededCount: number;
      failedCount: number;
    }
  | { ok: false; reason: string };
