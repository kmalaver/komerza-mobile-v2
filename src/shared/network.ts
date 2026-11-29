import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

/**
 * Whether the device has a connection, as React Query sees it (wired to
 * expo-network in query-client.ts). For online-only actions the user waits
 * on: disable them and say why, instead of letting the request pause.
 */
export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline);
}

// Module scope: a new subscribe function on every render would resubscribe each time.
const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const isOnline = () => onlineManager.isOnline();
