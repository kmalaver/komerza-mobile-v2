import type { SyncStatus } from "@powersync/react-native";

import { connector } from "@/shared/db/connector";
import { powersync } from "@/shared/db/database";
import { kickUploads, retryAllUploads } from "@/shared/uploads/upload-queue";

import { CONNECT_OPTIONS } from "./sync-provider";

/** Past this the button frees up; sync goes on in the background. */
const SYNC_TIMEOUT_MS = 60_000;

/** Whether a sync started at `since` ended: a checkpoint applied with nothing left uploading, or an error. */
export function isSyncSettled(status: SyncStatus, since: number): boolean {
  const flow = status.dataFlowStatus;
  if (flow.uploadError || flow.downloadError) return true;
  return (status.lastSyncedAt?.getTime() ?? 0) >= since && !flow.uploading && !flow.downloading;
}

/**
 * "Sincronizar ahora": photos go up again (failed ones included), and
 * PowerSync reconnects, which uploads the pending changes and asks the
 * server for a fresh checkpoint. Resolves once that checkpoint is applied;
 * throws on a sync error or after SYNC_TIMEOUT_MS.
 */
export async function syncNow(): Promise<void> {
  await retryAllUploads();
  kickUploads();

  const since = Date.now();
  // A new connect replaces the running one (same connector and options).
  await powersync.connect(connector, CONNECT_OPTIONS);

  // Only statuses from here on: the current one may still hold an old error.
  const before = powersync.currentStatus;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
  try {
    // Resolves on abort too; the status says which.
    await powersync.waitForStatus((status) => status !== before && isSyncSettled(status, since), controller.signal);
  } finally {
    clearTimeout(timer);
  }

  const status = powersync.currentStatus;
  if (status === before || !isSyncSettled(status, since)) throw new Error("sync timed out");
  const error = status.dataFlowStatus.uploadError ?? status.dataFlowStatus.downloadError;
  if (error) throw error;
}
