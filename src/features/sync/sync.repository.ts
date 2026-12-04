import { asc, count, desc, eq, inArray, ne, sum } from "drizzle-orm";

import { db, powersync } from "@/shared/db/database";
import { syncRejections, uploadQueue } from "@/shared/db/schema";
import { uploadFile } from "@/shared/uploads/upload-files";

import type { QueuedPhoto, SyncIssue, SyncRepository } from "./sync.types";

/** The newest refused changes shown; older ones stay in the table. */
const MAX_REJECTIONS = 100;

type UploadRow = Pick<
  typeof uploadQueue.$inferSelect,
  "id" | "local_path" | "size" | "state" | "attempts" | "last_error" | "created_at"
>;
type RejectionRow = typeof syncRejections.$inferSelect;

function localUri(localPath: string): string | null {
  const file = uploadFile(localPath);
  return file.exists ? file.uri : null;
}

export function toQueuedPhoto(row: UploadRow): QueuedPhoto {
  return {
    id: row.id,
    uri: localUri(row.local_path),
    size: row.size,
    state: row.state === "failed" ? "failed" : "queued",
    attempts: row.attempts,
    lastError: row.last_error,
    createdAt: row.created_at,
  };
}

/** Refused changes and failed photos together, newest first. Pure but for the file check. */
export function toSyncIssues(rejections: RejectionRow[], failed: UploadRow[]): SyncIssue[] {
  const issues: SyncIssue[] = [
    ...rejections.map((row) => ({
      kind: "rejected" as const,
      id: row.id,
      code: row.code ?? "unknown",
      message: row.message ?? "",
      table: row.table_name,
      rowId: row.row_id,
      createdAt: row.created_at ?? "",
    })),
    ...failed.map((row) => ({
      kind: "photo" as const,
      id: row.id,
      uri: localUri(row.local_path),
      lastError: row.last_error,
      createdAt: row.created_at,
    })),
  ];
  return issues.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const uploadColumns = {
  id: uploadQueue.id,
  local_path: uploadQueue.local_path,
  size: uploadQueue.size,
  state: uploadQueue.state,
  attempts: uploadQueue.attempts,
  last_error: uploadQueue.last_error,
  created_at: uploadQueue.created_at,
};

export const syncRepository: SyncRepository = {
  async getPending() {
    const [stats, [photos]] = await Promise.all([
      powersync.getUploadQueueStats(),
      db.select({ n: count() }).from(uploadQueue).where(eq(uploadQueue.state, "queued")),
    ]);
    return { changes: stats.count, photos: photos?.n ?? 0 };
  },

  async getStorage() {
    const [pageCount, pageSize, stats, [photos]] = await Promise.all([
      powersync.get<{ page_count: number }>("PRAGMA page_count"),
      powersync.get<{ page_size: number }>("PRAGMA page_size"),
      powersync.getUploadQueueStats(true),
      // Canceled rows' files are deleted on the worker's next start.
      db.select({ bytes: sum(uploadQueue.size) }).from(uploadQueue).where(ne(uploadQueue.state, "canceled")),
    ]);
    return {
      database: pageCount.page_count * pageSize.page_size,
      photos: Number(photos?.bytes ?? 0),
      pendingChanges: stats.size ?? 0,
    };
  },

  async listQueuedPhotos() {
    const rows = await db
      .select(uploadColumns)
      .from(uploadQueue)
      .where(inArray(uploadQueue.state, ["queued", "failed"]))
      .orderBy(asc(uploadQueue.created_at));
    return rows.map(toQueuedPhoto);
  },

  async listIssues() {
    const [rejections, failed] = await Promise.all([
      db.select().from(syncRejections).orderBy(desc(syncRejections.created_at)).limit(MAX_REJECTIONS),
      db.select(uploadColumns).from(uploadQueue).where(eq(uploadQueue.state, "failed")),
    ]);
    return toSyncIssues(rejections, failed);
  },
};
