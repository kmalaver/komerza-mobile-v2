import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { queryClient } from "@/shared/query-client";

import { cashRepository } from "./cash.repository";
import { cashService } from "./cash.service";
import { PendingChangesError, countPendingChanges } from "@/features/sync/pending-changes";

export const cashKeys = {
  all: ["cash"] as const,
  current: () => [...cashKeys.all, "current"] as const,
  canAutoOpen: () => [...cashKeys.all, "can-auto-open"] as const,
  summary: () => [...cashKeys.all, "summary"] as const,
  closeCheck: () => [...cashKeys.all, "close-check"] as const,
  closeSummary: () => [...cashKeys.all, "close-summary"] as const,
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
  summary: () =>
    queryOptions({
      queryKey: cashKeys.summary(),
      queryFn: () => cashRepository.getSummary(),
      meta: { tables: ["unit_cash", "unit_cash_movements", "sale_payments", "cash_snapshots"] },
    }),
  closeCheck: () =>
    queryOptions({
      queryKey: cashKeys.closeCheck(),
      queryFn: () => cashRepository.getCloseCheck(),
      meta: { tables: ["unit_cash", "cash_snapshots", "sale_payments", "unit_cash_movements", "sale_unpayments", "pre_movements", "presales"] },
    }),
  closeSummary: () =>
    queryOptions({
      queryKey: cashKeys.closeSummary(),
      queryFn: () => cashRepository.getCloseSummary(),
      meta: {
        tables: [
          "unit_cash",
          "cash_snapshots",
          "sales",
          "sale_payments",
          "sale_unpayments",
          "unit_cash_movements",
          "movement_types",
          "pre_movements",
          "presales",
        ],
      },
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

/** Amounts of the open cash (Home's cash card). */
export function useCashSummary() {
  const isFocused = useIsFocused();
  return useQuery({ ...cashQueries.summary(), subscribed: isFocused });
}

/** Visits and pending reviews: blockers for closing, and Home's pending-approvals badge. */
export function useCashCloseCheck() {
  const isFocused = useIsFocused();
  return useQuery({ ...cashQueries.closeCheck(), subscribed: isFocused });
}

/** The close-cash screen's figures. */
export function useCashCloseSummary() {
  const isFocused = useIsFocused();
  return useQuery({ ...cashQueries.closeSummary(), subscribed: isFocused });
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

/** Whether local changes still wait to upload; closing is refused until they're on the server. */
export async function hasPendingChanges() {
  return (await countPendingChanges()) > 0;
}

/**
 * Closes the cash on the server. Refused while local changes are waiting to
 * upload: the server rejects writes to a closed cash, so they'd be lost.
 */
export function useCloseCash() {
  return useMutation({
    mutationFn: async () => {
      if (await hasPendingChanges()) throw new PendingChangesError();
      await cashService.close();
    },
    networkMode: "online",
  });
}
