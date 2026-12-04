import { uuidv7 } from "uuidv7";

import { appInfo } from "@/config/app-info";
import type { Tx } from "@/shared/db/database";
import { PHOTO_UPLOAD } from "@/shared/photos/pick-photos";

import { deleteLocalFile } from "./upload-files";
import { cancelUploads, getLocalFile, insertUpload, prepareUpload, type PreparedUpload } from "./upload-queue";

/**
 * Photos attached to a record (`*_files` tables): the steps every repository
 * repeats around `prepareUpload` / `insertUpload`.
 */

/** Copies compressed photos into the uploads folder, one at a time (parallel copies can run out of memory). */
export function preparePhotos(uris: string[], type: string): Promise<PreparedUpload[]> {
  return uris.reduce<Promise<PreparedUpload[]>>(
    async (done, uri) => [...(await done), await prepareUpload(uri, { type, ...PHOTO_UPLOAD })],
    Promise.resolve([]),
  );
}

/**
 * Runs the record's write (its transaction). If it fails, deletes the copies
 * `preparePhotos` made for it: they'd never be queued.
 */
export async function discardOnFailure<T>(uploads: PreparedUpload[], write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    for (const upload of uploads) deleteLocalFile(upload.localPath);
    throw error;
  }
}

/** Inside the transaction that deletes these `*_files` rows: their photos not uploaded yet never will be. */
export function cancelPhotoUploads(tx: Tx, rows: { path: string | null }[]) {
  return cancelUploads(
    tx,
    rows.flatMap((row) => (row.path ? [row.path] : [])),
  );
}

/** Inside the record's transaction: each file row (built by `insertRow`) and its upload. */
export async function insertPhotoFiles(
  tx: Tx,
  uploads: PreparedUpload[],
  insertRow: (upload: PreparedUpload) => Promise<unknown>,
) {
  for (const upload of uploads) {
    await insertRow(upload);
    await insertUpload(tx, upload);
  }
}

/** Common columns of a `*_files` row; add the parent id. */
export function fileRow(upload: PreparedUpload, now: string, uploadedBy?: string | null) {
  return {
    id: uuidv7(),
    file_path: upload.remotePath,
    metadata: JSON.stringify({
      size: upload.size,
      content_type: upload.mime,
      original_name: upload.remotePath.split("/").pop(),
      ...(uploadedBy ? { uploaded_by: uploadedBy } : {}),
    }),
    created_at: now,
  };
}

/** Where to show stored files: the local copy while the device has it, else the media URL. */
export async function resolveFiles(rows: { id: string; path: string | null }[]): Promise<{ id: string; uri: string }[]> {
  const files: { id: string; uri: string }[] = [];
  for (const { id, path } of rows) {
    if (!path) continue;
    files.push({ id, uri: (await getLocalFile(path)) ?? `${appInfo.mediaUrl}/${path}` });
  }
  return files;
}
