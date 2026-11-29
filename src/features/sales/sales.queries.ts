import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import type { NewSale } from "./new-sale-schema";
import { salesRepository } from "./sales.repository";

/**
 * React Query layer for loans: keys, cache settings and the tables each query
 * reads. Screens use these hooks only, never the repository.
 *
 * All local data, so the client defaults apply (`networkMode: "always"`,
 * `staleTime: Infinity`): reads work offline and refresh when the tables in
 * `meta.tables` change.
 */
export const salesKeys = {
  all: ["sales"] as const,
  list: () => [...salesKeys.all, "list"] as const,
  detail: (id: string) => [...salesKeys.all, "detail", id] as const,
};

/** Factories, so prefetching and cache reads use the same key and function. */
export const salesQueries = {
  list: () =>
    queryOptions({
      queryKey: salesKeys.list(),
      queryFn: () => salesRepository.list(),
      meta: { tables: ["sales", "customers"] },
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: salesKeys.detail(id),
      queryFn: () => salesRepository.getById(id),
      meta: { tables: ["sales", "customers", "sale_payments"] },
    }),
};

/** Loans list. Stops observing while its screen is unfocused; refreshes on return if stale. */
export function useSales() {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.list(), subscribed: isFocused });
}

/** One loan, or `null` if it doesn't exist (e.g. removed by a sync). */
export function useSale(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.detail(id), subscribed: isFocused });
}

/** Creates a loan locally. No invalidation here: the write's change event does it. */
export function useCreateSale() {
  return useMutation({
    mutationFn: (input: NewSale) => salesRepository.create(input),
  });
}
