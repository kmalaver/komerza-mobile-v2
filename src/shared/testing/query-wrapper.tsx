import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { queryClient } from "@/shared/query-client";

// Tests use the app's client, with one change: no garbage-collection timers.
// The real 30 min (queries) / 5 min (mutations) timers would outlive the test
// file and keep the Jest worker from exiting. Infinity schedules none.
const defaults = queryClient.getDefaultOptions();
queryClient.setDefaultOptions({
  queries: { ...defaults.queries, gcTime: Infinity },
  mutations: { ...defaults.mutations, gcTime: Infinity },
});

/**
 * Wraps hooks/components under test in the app's real QueryClient, so they
 * get the same defaults (`networkMode`, `staleTime`, …, except `gcTime`) and the same cache
 * `invalidateTables` works on. Call `resetQueryClient` in `afterEach`.
 */
export function QueryWrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

export function resetQueryClient() {
  queryClient.clear();
}
