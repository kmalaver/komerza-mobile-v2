import { useSyncExternalStore } from "react";

import { powersync } from "./database";

/**
 * Whether the local DB finished opening (schema applied, saved sync status
 * loaded). Until then `currentStatus` holds defaults, not the device's state.
 */
export function useDbReady(): boolean {
  return useSyncExternalStore(subscribeReady, isReady);
}

export const subscribeReady = (onChange: () => void) =>
  powersync.registerListener({ initialized: onChange, statusChanged: onChange });
const isReady = () => powersync.ready;
