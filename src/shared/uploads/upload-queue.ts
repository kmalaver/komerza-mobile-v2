import { and, eq, inArray, ne } from "drizzle-orm";
import { uuidv7 } from "uuidv7";

import { db, type Tx } from "@/shared/db/database";
import { units, uploadQueue } from "@/shared/db/schema";

import { copyIntoUploads, uploadFile } from "./upload-files";

export { kickUploads } from "./upload-worker";

export type PreparedUpload = {
  id: string;
  /** File name in the uploads folder; see `uploadFile`. */
  localPath: string;
  /** S3 key, `org/type/yyyy/uuid.ext`; also what goes in the `*_files.file_path` column. */
  remotePath: string;
  mime: string;
  size: number;
};

/**
 * Step 1 of queuing a file: copies it into the app's uploads folder and
 * names its S3 path. Call before the business transaction (a file copy can't
 * be part of it). If the transaction fails, delete the copy (`deleteLocalFile`).
 *
 * Image compression is the caller's job, before this.
 *
 * @param type path segment by kind of file, as today (e.g. "sales", "customers")
 */
export async function prepareUpload(
  sourceUri: string,
  { type, mime, ext }: { type: string; mime: string; ext: string },
): Promise<PreparedUpload> {
  const [unit] = await db.select({ orgId: units.org_id }).from(units).limit(1);
  if (!unit?.orgId) throw new Error("prepareUpload: unit not synced yet");

  const id = uuidv7();
  const name = `${id}.${ext}`;
  const file = await copyIntoUploads(sourceUri, name);
  return {
    id,
    localPath: name,
    remotePath: [unit.orgId, type, new Date().getFullYear(), `${id}.${ext}`].join("/"),
    mime,
    size: file.size ?? 0,
  };
}

/**
 * Step 2: queues the prepared file inside the caller's transaction, next to
 * the business row and its `*_files` row. Call `kickUploads()` after commit.
 */
export async function insertUpload(tx: Tx, upload: PreparedUpload) {
  await tx.insert(uploadQueue).values({
    id: upload.id,
    remote_path: upload.remotePath,
    local_path: upload.localPath,
    mime: upload.mime,
    size: upload.size,
    state: "queued",
    attempts: 0,
    next_attempt_at: 0,
    created_at: new Date().toISOString(),
  });
}

/**
 * The local copy of a file, while the device still has it (pending, or
 * uploaded in the last few days); null otherwise, so the screen uses the S3
 * URL. `remotePath` is the `*_files.file_path` value.
 */
export async function getLocalFile(remotePath: string): Promise<string | null> {
  const [row] = await db
    .select({ localPath: uploadQueue.local_path })
    .from(uploadQueue)
    .where(eq(uploadQueue.remote_path, remotePath))
    .limit(1);
  if (!row) return null;
  const file = uploadFile(row.localPath);
  return file.exists ? file.uri : null;
}

/**
 * Inside the transaction that deletes `*_files` rows: their uploads not done
 * yet won't go up (a photo removed before it was uploaded). The worker's
 * cleanup deletes their files.
 */
export async function cancelUploads(tx: Tx, remotePaths: string[]) {
  if (remotePaths.length === 0) return;
  await tx
    .update(uploadQueue)
    .set({ state: "canceled" })
    .where(and(inArray(uploadQueue.remote_path, remotePaths), ne(uploadQueue.state, "done")));
}

/**
 * "Sincronizar ahora": every `failed` upload is queued again (past the
 * worker's own retry limit: the user asked) and queued ones skip their
 * backoff, which starts over. Call `kickUploads()` after.
 */
export async function retryAllUploads() {
  await db
    .update(uploadQueue)
    .set({ state: "queued", next_attempt_at: 0, attempts: 0 })
    .where(inArray(uploadQueue.state, ["queued", "failed"]));
}
