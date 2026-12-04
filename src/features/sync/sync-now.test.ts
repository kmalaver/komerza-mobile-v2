import type { SyncStatus } from "@powersync/react-native";

import { isSyncSettled } from "./sync-now";

jest.mock("@/shared/db/connector", () => ({}));
jest.mock("@/shared/db/database", () => ({}));
jest.mock("@/shared/uploads/upload-queue", () => ({}));
jest.mock("./sync-provider", () => ({}));

const SINCE = 1_000;

const status = (over: { lastSyncedAt?: number; uploading?: boolean; downloading?: boolean; error?: boolean }) =>
  ({
    lastSyncedAt: over.lastSyncedAt === undefined ? undefined : new Date(over.lastSyncedAt),
    dataFlowStatus: {
      uploading: over.uploading ?? false,
      downloading: over.downloading ?? false,
      uploadError: over.error ? new Error("boom") : undefined,
    },
  }) as unknown as SyncStatus;

describe("isSyncSettled", () => {
  it("waits for a checkpoint applied after the start", () => {
    expect(isSyncSettled(status({}), SINCE)).toBe(false);
    expect(isSyncSettled(status({ lastSyncedAt: SINCE - 1 }), SINCE)).toBe(false);
    expect(isSyncSettled(status({ lastSyncedAt: SINCE }), SINCE)).toBe(true);
  });

  it("waits while still uploading or downloading", () => {
    expect(isSyncSettled(status({ lastSyncedAt: SINCE, uploading: true }), SINCE)).toBe(false);
    expect(isSyncSettled(status({ lastSyncedAt: SINCE, downloading: true }), SINCE)).toBe(false);
  });

  it("ends on an error", () => {
    expect(isSyncSettled(status({ error: true }), SINCE)).toBe(true);
  });
});
