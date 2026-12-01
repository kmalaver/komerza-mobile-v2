import type { SyncStatus } from "@powersync/react-native";

/** Progress of a download the user is waiting on. */
export type DownloadState = {
  /** 0–1; null until the service reports totals. */
  fraction: number | null;
  connected: boolean;
  error: string | null;
};

/** Pure (types only), so it can be tested with plain objects. */
export function getDownloadState(status: SyncStatus): DownloadState {
  const progress = status.downloadProgress;
  return {
    fraction: progress && progress.totalOperations > 0 ? Math.min(1, progress.downloadedFraction) : null,
    connected: status.connected,
    error: status.downloadError?.message ?? null,
  };
}
