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
