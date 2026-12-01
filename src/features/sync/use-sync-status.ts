import type { SyncStatus } from "@powersync/react-native";
import { useSyncExternalStore } from "react";

import { powersync } from "@/shared/db/database";
import { subscribeReady } from "@/shared/db/use-db-ready";

/**
 * The live PowerSync status. A new object on every change (each progress
 * tick, upload start/end…), so only for components that show it while
 * mounted, like DownloadProgress. For a flag, use a narrow hook below.
 */
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, getStatus);
}

/**
 * Whether the first full sync completed (stored in the DB); `undefined`
 * while the DB is still opening and the stored value isn't loaded yet, so
 * callers don't mistake "not known" for "not synced". A primitive snapshot,
 * so it re-renders only when it changes.
 */
export function useHasSynced(): boolean | undefined {
  return useSyncExternalStore(subscribeReady, getHasSynced);
}

// Module scope: stable functions for useSyncExternalStore.
const subscribe = (onChange: () => void) => powersync.registerListener({ statusChanged: onChange });
const getStatus = () => powersync.currentStatus;
const getHasSynced = () => (powersync.ready ? powersync.currentStatus.hasSynced === true : undefined);
