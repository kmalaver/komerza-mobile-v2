import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query";
import * as Network from "expo-network";
import { AppState } from "react-native";

/**
 * Single client for the whole app, created at module scope so it survives
 * re-renders of the root layout.
 *
 * The defaults are for local data (the synced DB), which most screens read:
 * - `networkMode: "always"`: local reads and writes never pause while offline.
 *   Server-only calls must set `networkMode: "online"` (plus `retry: 1` and a
 *   short `staleTime`) in their query/mutation options, so they wait for the
 *   connection instead of failing. Forgetting it fails loudly with the network
 *   error; forgetting "always" on a local query would hang it, silently and
 *   only offline. Hence this default.
 * - `staleTime: Infinity`: local data goes stale when the DB changes (the
 *   query gets invalidated), not after a timer.
 * - `retry: 0`: a failing SQL statement fails the same way every time.
 *
 * Refetching when a screen regains focus: pass `subscribed: useIsFocused()`
 * (from expo-router) to `useQuery`. Unfocused screens stop observing, and a
 * stale query refetches when its screen is focused again. `gcTime` is long so
 * a tab left for a while still has its data to show while it refreshes.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: "always",
      staleTime: Infinity,
      gcTime: 30 * 60_000,
      retry: 0,
      refetchOnWindowFocus: false,
    },
    mutations: {
      networkMode: "always",
    },
  },
});

// React Query is built for the web: without these it treats the app as always
// focused and always online. With them, intervals and retries pause while the
// app is in the background, and queries and mutations pause while offline
// (instead of failing) and resume once the connection is back.

focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener("change", (state) => {
    setFocused(state === "active");
  });
  return () => subscription.remove();
});

onlineManager.setEventListener((setOnline) => {
  // Unknown (`undefined`) counts as online, so nothing pauses on a missing reading.
  const subscription = Network.addNetworkStateListener((state) => {
    setOnline(state.isConnected !== false);
  });
  return () => subscription.remove();
});
