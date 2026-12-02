import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";

import { queryClient } from "@/shared/query-client";

import { cashRepository } from "./cash.repository";
import { cashService } from "./cash.service";
import { PendingChangesError, countPendingChanges } from "./pending-changes";

export const cashKeys = {
  all: ["cash"] as const,
  current: () => [...cashKeys.all, "current"] as const,
  canAutoOpen: () => [...cashKeys.all, "can-auto-open"] as const,
};

export const cashQueries = {
  current: () =>
    queryOptions({
      queryKey: cashKeys.current(),
      queryFn: () => cashRepository.getCurrent(),
      meta: { tables: ["unit_cash"] },
    }),
  canAutoOpen: () =>
    queryOptions({
      queryKey: cashKeys.canAutoOpen(),
      queryFn: () => cashRepository.canAutoOpen(),
      meta: { tables: ["units"] },
    }),
};

/**
 * The open cash, or null. Read by the paired layout's guards, so always
 * observed (no `subscribed: useIsFocused()`).
 */
export function useCurrentCash() {
  return useQuery(cashQueries.current());
}

/**
 * Reads the open cash now, ignoring the cached value, and updates the cache so
 * the guards see the same answer.
 */
export function fetchCurrentCash() {
  return queryClient.fetchQuery({ ...cashQueries.current(), staleTime: 0 });
}

export function useCanAutoOpenCash() {
  return useQuery(cashQueries.canAutoOpen());
}

/**
 * Opens the cash on the server. Success doesn't mean it's usable yet: the
 * cash row arrives with its data in one sync checkpoint, and the guard moves
 * into the app then.
 */
export function useOpenCash() {
  return useMutation({
    mutationFn: () => cashService.open(),
    networkMode: "online",
  });
}

/**
 * Closes the cash on the server. Refused while local changes are waiting to
 * upload: the server rejects writes to a closed cash, so they'd be lost.
 */
export function useCloseCash() {
  return useMutation({
    mutationFn: async () => {
      if ((await countPendingChanges()) > 0) throw new PendingChangesError();
      await cashService.close();
    },
    networkMode: "online",
  });
}
