import { onlineManager } from "@tanstack/react-query";
import { and, asc, eq, lt, lte, min, or, sql } from "drizzle-orm";
import { UploadType } from "expo-file-system";
import { AppState } from "react-native";

import { appInfo } from "@/config/app-info";
import { usePairing } from "@/features/pairing/pairing-store";
import { db } from "@/shared/db/database";
import { uploadQueue } from "@/shared/db/schema";

import { isPermanentUploadError, nextBackoffMs } from "./backoff";
import { deleteLocalFile, uploadFile } from "./upload-files";

/**
 * Uploads queued files to S3 through `POST /powersync/upload-file`, one at a
 * time. Triggers: enqueue (`kickUploads`), back online and app active (both
 * skip the backoff: the network may be back), and a timer for the next retry. An uploaded row becomes `done` and its local
 * file is kept KEEP_UPLOADED_MS (screens show it offline; see getLocalFile),
 * then deleted by cleanUpUploaded.
 */

const KEEP_UPLOADED_MS = 3 * 24 * 60 * 60_000;
/** A `failed` upload (refused by the server, file missing) is tried again on this many worker starts. */
const MAX_FAILURES = 3;

// A rural link can go quiet for tens of seconds and still recover; a full
// minute without a byte is a dead socket (same as v1).
const STALL_TIMEOUT_MS = 60_000;
const STALL_CHECK_MS = 5_000;

type Row = typeof uploadQueue.$inferSelect;
type Result = { kind: "done" } | { kind: "failed"; error: string } | { kind: "retry"; error: string; network: boolean };

let started = false;
let running = false;
let rerun = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Processes the queue now (no-op while stopped; coalesces while running). */
export function kickUploads() {
  if (!started) return;
  if (running) {
    rerun = true;
    return;
  }
  void run();
}

/** Starts the worker; returns stop. Mounted by SyncProvider while paired. */
export function startUploadWorker(): () => void {
  started = true;
  const offOnline = onlineManager.subscribe((online) => online && retryNow());
  const appState = AppState.addEventListener("change", (s) => s === "active" && retryNow());
  void cleanUpUploaded().catch((error) => console.warn("upload cleanup", error));
  void requeueFailed()
    .catch((error) => console.warn("upload requeue", error))
    .finally(kickUploads);
  return () => {
    started = false;
    clearTimeout(timer);
    offOnline();
    appState.remove();
  };
}

/** Queued rows skip their backoff, then the queue runs. */
function retryNow() {
  void makeQueuedDue()
    .catch((error) => console.warn("upload retry", error))
    .finally(kickUploads);
}

async function run() {
  running = true;
  try {
    do {
      rerun = false;
      while (started && onlineManager.isOnline() && (await processNext())) {
        // keep going
      }
    } while (rerun && started);
    await scheduleNextRetry();
  } catch (error) {
    // A DB error (e.g. during unpair): try again on the next trigger.
    console.warn("upload worker", error);
  } finally {
    running = false;
  }
}

/** Uploads the next due row. False when there's nothing due or the network is down. */
async function processNext(): Promise<boolean> {
  const [row] = await db
    .select()
    .from(uploadQueue)
    .where(and(eq(uploadQueue.state, "queued"), lte(uploadQueue.next_attempt_at, Date.now())))
    .orderBy(asc(uploadQueue.created_at))
    .limit(1);
  if (!row) return false;

  const result = await upload(row);
  if (result.kind === "done") {
    await db
      .update(uploadQueue)
      .set({ state: "done", done_at: Date.now(), last_error: null })
      // Not if it was canceled meanwhile: cleanup deletes its file.
      .where(and(eq(uploadQueue.id, row.id), eq(uploadQueue.state, "queued")));
  } else if (result.kind === "failed") {
    await db
      .update(uploadQueue)
      .set({ state: "failed", last_error: result.error, attempts: row.attempts + 1, failures: (row.failures ?? 0) + 1 })
      // Not if it was canceled meanwhile: a failed row is tried again later.
      .where(and(eq(uploadQueue.id, row.id), eq(uploadQueue.state, "queued")));
  } else {
    const attempts = row.attempts + 1;
    await db
      .update(uploadQueue)
      .set({ attempts, last_error: result.error, next_attempt_at: Date.now() + nextBackoffMs(attempts) })
      .where(eq(uploadQueue.id, row.id));
    // No connection: the other rows would fail the same way.
    if (result.network) return false;
  }
  return true;
}

async function upload(row: Row): Promise<Result> {
  const token = usePairing.getState().token;
  if (!token) return { kind: "retry", error: "not paired", network: true };

  const file = uploadFile(row.local_path);
  if (!file.exists) return { kind: "failed", error: "local file missing" };

  // TODO: could be further optimized by uploading directly to S3 (presigned
  // URL from the API) instead of streaming every byte through komerza-api.

  let lastProgressAt = Date.now();
  let stalled = false;
  const task = file.createUploadTask(`${appInfo.apiUrl}/powersync/upload-file`, {
    httpMethod: "POST",
    uploadType: UploadType.BINARY_CONTENT,
    headers: {
      "Content-Type": row.mime,
      "Content-Disposition": `attachment; filename="${row.remote_path}"`,
      "X-Device-Token": token,
    },
    onProgress: () => {
      lastProgressAt = Date.now();
    },
  });
  // The task has no timeout of its own, and one hung socket would block the
  // whole queue behind it.
  const watchdog = setInterval(() => {
    if (Date.now() - lastProgressAt < STALL_TIMEOUT_MS) return;
    stalled = true;
    task.cancel();
  }, STALL_CHECK_MS);

  try {
    const res = await task.uploadAsync();
    if (res.status >= 200 && res.status < 300) return { kind: "done" };
    const error = `HTTP ${res.status}: ${res.body.slice(0, 200)}`;
    if (isPermanentUploadError(res.status)) return { kind: "failed", error };
    // 401: the device token is refused, the other rows would be too.
    return { kind: "retry", error, network: res.status === 401 };
  } catch (error) {
    return {
      kind: "retry",
      error: stalled ? "stalled" : String(error),
      network: true,
    };
  } finally {
    clearInterval(watchdog);
    task.release();
  }
}

/** Wakes the worker when the earliest backed-off row is due. */
async function scheduleNextRetry() {
  clearTimeout(timer);
  // Offline: the online listener kicks the worker when the network is back.
  if (!started || !onlineManager.isOnline()) return;
  const [next] = await db
    .select({ at: min(uploadQueue.next_attempt_at) })
    .from(uploadQueue)
    .where(eq(uploadQueue.state, "queued"));
  if (next?.at == null) return;
  // At least 1 s, so rows left due by a network failure don't spin the loop.
  timer = setTimeout(kickUploads, Math.max(1_000, next.at - Date.now()));
}

/** Deletes uploaded files (and their rows) older than KEEP_UPLOADED_MS, and canceled ones. Runs on worker start. */
async function cleanUpUploaded() {
  const old = await db
    .select({ id: uploadQueue.id, localPath: uploadQueue.local_path })
    .from(uploadQueue)
    .where(
      or(
        and(eq(uploadQueue.state, "done"), lt(uploadQueue.done_at, Date.now() - KEEP_UPLOADED_MS)),
        eq(uploadQueue.state, "canceled"),
      ),
    );
  for (const row of old) {
    deleteLocalFile(row.localPath);
    await db.delete(uploadQueue).where(eq(uploadQueue.id, row.id));
  }
}

async function makeQueuedDue() {
  await db.update(uploadQueue).set({ next_attempt_at: 0 }).where(eq(uploadQueue.state, "queued"));
}

/** Queues `failed` uploads again, a few times: a refusal can be temporary (a server deploy, a fixed bug). */
async function requeueFailed() {
  await db
    .update(uploadQueue)
    .set({ state: "queued", next_attempt_at: 0, attempts: 0 })
    .where(and(eq(uploadQueue.state, "failed"), lt(sql`coalesce(${uploadQueue.failures}, 0)`, MAX_FAILURES)));
}
