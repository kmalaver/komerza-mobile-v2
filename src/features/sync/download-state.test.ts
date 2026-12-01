import type { SyncStatus } from "@powersync/react-native";

import { getDownloadState } from "./download-state";

function status({
  progress,
  connected = true,
  error,
}: {
  progress?: { totalOperations: number; downloadedFraction: number };
  connected?: boolean;
  error?: string;
}): SyncStatus {
  return {
    connected,
    downloadError: error ? new Error(error) : undefined,
    downloadProgress: progress ?? null,
  } as unknown as SyncStatus;
}

describe("getDownloadState", () => {
  it("reports the download fraction", () => {
    expect(getDownloadState(status({ progress: { totalOperations: 40, downloadedFraction: 0.25 } }))).toEqual({
      fraction: 0.25,
      connected: true,
      error: null,
    });
  });

  it("has no fraction before totals, and passes the download error", () => {
    expect(
      getDownloadState(status({ progress: { totalOperations: 0, downloadedFraction: 0 }, connected: false, error: "boom" })),
    ).toEqual({ fraction: null, connected: false, error: "boom" });
  });

  it("has no fraction without progress", () => {
    expect(getDownloadState(status({})).fraction).toBeNull();
  });
});
