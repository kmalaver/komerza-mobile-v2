import type { ReactNode } from "react";

/**
 * Mounted only while the device is paired, around both the unlock screen and
 * the app, since both read from the synced local DB (device password, unit).
 *
 * TODO: open/connect the local DB here, disconnect on unmount, and call
 * `usePairing.getState().unpair()` when the unit reports `device_synced = 0`.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  return children;
}
