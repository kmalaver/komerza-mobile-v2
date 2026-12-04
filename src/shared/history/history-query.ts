import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import { usePairing } from "@/features/pairing/pairing-store";
import { ApiError } from "@/shared/api/api-error";
import { queryClient } from "@/shared/query-client";

import { historyCache } from "./history-cache";

/**
 * The standard for data the device no longer syncs: an endpoint returns a
 * server-built view, cached on the device (history-cache.ts). A query shows the
 * cached copy at once (offline too) and, with a connection, asks the server
 * again once it's older than HISTORY_STALE_MS. Fetch errors keep the cached copy.
 *
 * Keys start with `historyKeys.all`, so an unpair drops them all. The synced
 * data wins over these copies: callers show a history entry only when the
 * device doesn't have it.
 */
export const historyKeys = {
  all: ["history"] as const,
};

/** Older than this, an open asks the server again (when online). */
export const HISTORY_STALE_MS = 5 * 60_000;

/** Server-only: wait for the connection, one retry, never on a 4xx (it would fail the same way). */
const onlineOptions = {
  staleTime: HISTORY_STALE_MS,
  networkMode: "online" as const,
  retry: (failures: number, error: Error) => failures < 1 && !(error instanceof ApiError && error.status < 500),
};

export function historyQueryOptions<T>({
  key,
  fetch,
}: {
  key: readonly ["history", ...unknown[]];
  fetch: () => Promise<T>;
}) {
  const cacheKey = JSON.stringify(key);
  return queryOptions({
    queryKey: key,
    queryFn: async () => {
      const data = await fetch();
      historyCache.set(cacheKey, data);
      return data;
    },
    initialData: () => historyCache.get<T>(cacheKey)?.data,
    initialDataUpdatedAt: () => historyCache.get<T>(cacheKey)?.fetchedAt,
    ...onlineOptions,
  });
}

/**
 * Paged by cursor: only the first page is cached (what opens first); the
 * following ones need a connection.
 */
export function historyInfiniteQueryOptions<P extends { nextCursor: string | null }>({
  key,
  fetchPage,
}: {
  key: readonly ["history", ...unknown[]];
  fetchPage: (cursor: string | null) => Promise<P>;
}) {
  const cacheKey = JSON.stringify(key);
  return infiniteQueryOptions({
    queryKey: key,
    queryFn: async ({ pageParam }) => {
      const page = await fetchPage(pageParam);
      if (pageParam === null) historyCache.set(cacheKey, page);
      return page;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    initialData: () => {
      const first = historyCache.get<P>(cacheKey)?.data;
      return first ? { pages: [first], pageParams: [null] } : undefined;
    },
    initialDataUpdatedAt: () => historyCache.get<P>(cacheKey)?.fetchedAt,
    ...onlineOptions,
  });
}

// An unpair wipes the copies, like the rest of the device's data.
usePairing.subscribe((state, prev) => {
  if (prev.token !== null && state.token === null) {
    historyCache.clear();
    queryClient.removeQueries({ queryKey: historyKeys.all });
  }
});
