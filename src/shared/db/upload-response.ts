/**
 * What to do with one client transaction after POST /powersync/v2/upload-data.
 * Pure (no DB import) so it can be unit-tested.
 *
 * - `ok`: written whole → `complete()`.
 * - `rejected`: refused whole, for good → record it in `sync_rejections`, then
 *   `complete()` so the queue moves on.
 * - `retry`: server or network trouble → throw, PowerSync retries later.
 */
export type UploadOutcome =
  | { kind: "ok" }
  | {
      kind: "rejected";
      code: string;
      message: string;
      opIndex: number | null;
      table: string | null;
      id: string | null;
    }
  | { kind: "retry"; reason: string };

type V2Body = {
  status?: string;
  code?: string;
  message?: string;
  op_index?: number;
  table?: string;
  id?: string;
};

export function classifyUploadResponse(status: number, body: unknown): UploadOutcome {
  if (status < 200 || status >= 300) return { kind: "retry", reason: `HTTP ${status}` };

  const b = (typeof body === "object" && body !== null ? body : {}) as V2Body;
  if (b.status === "ok") return { kind: "ok" };
  if (b.status === "rejected") {
    return {
      kind: "rejected",
      code: b.code ?? "unknown",
      message: b.message ?? "",
      opIndex: typeof b.op_index === "number" ? b.op_index : null,
      table: b.table ?? null,
      id: b.id ?? null,
    };
  }
  // A 2xx we don't understand (proxy page, old server): never drop the data.
  return { kind: "retry", reason: "unexpected response body" };
}

/**
 * What to do with a batch of client transactions after
 * POST /powersync/v2/upload-batch: the outcome of each transaction the server
 * processed, in order (each `ok` or `rejected`, as above), then:
 *
 * - `results`: `complete()` up to the last one with an outcome. With `retry`,
 *   throw afterwards so PowerSync retries the rest later; without it the rest
 *   go in the next call.
 * - `retry`: nothing was processed (server or network trouble) → throw.
 */
export type BatchOutcome =
  | { kind: "results"; outcomes: Exclude<UploadOutcome, { kind: "retry" }>[]; retry: boolean }
  | { kind: "retry"; reason: string };

type BatchBody = { results?: unknown; retry?: boolean };

export function classifyBatchResponse(status: number, body: unknown, sent: number): BatchOutcome {
  if (status < 200 || status >= 300) return { kind: "retry", reason: `HTTP ${status}` };

  const b = (typeof body === "object" && body !== null ? body : {}) as BatchBody;
  if (!Array.isArray(b.results) || b.results.length > sent) {
    return { kind: "retry", reason: "unexpected response body" };
  }

  const outcomes: Exclude<UploadOutcome, { kind: "retry" }>[] = [];
  for (const result of b.results) {
    const outcome = classifyUploadResponse(200, result);
    // A result we don't understand: stop there, never drop its data.
    if (outcome.kind === "retry") return toResults(outcomes, true);
    outcomes.push(outcome);
  }
  return toResults(outcomes, b.retry === true);
}

function toResults(outcomes: Exclude<UploadOutcome, { kind: "retry" }>[], retry: boolean): BatchOutcome {
  if (outcomes.length === 0) return { kind: "retry", reason: "no transaction processed" };
  return { kind: "results", outcomes, retry };
}
