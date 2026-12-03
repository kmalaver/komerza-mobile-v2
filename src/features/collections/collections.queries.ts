import { infiniteQueryOptions, keepPreviousData, queryOptions, useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import type { TableName } from "@/shared/data/tables";

import { collectionsRepository } from "./collections.repository";
import type { ApprovalRequest, CollectionQuery, PaymentInput, UnpaymentInput } from "./collections.types";

/**
 * React Query layer for the route. All local data, so the client defaults
 * apply (`networkMode: "always"`, `staleTime: Infinity`): it works offline and
 * refreshes when `meta.tables` change.
 */
export const collectionsKeys = {
  all: ["collections"] as const,
  list: (query: CollectionQuery) => [...collectionsKeys.all, "list", query] as const,
  counts: (search: string, unscheduled: boolean) => [...collectionsKeys.all, "counts", search, unscheduled] as const,
  payment: (saleId: string) => [...collectionsKeys.all, "payment", saleId] as const,
  reasons: () => [...collectionsKeys.all, "reasons"] as const,
};

const COLLECTION_TABLES: TableName[] = [
  "units",
  "unit_cash",
  "cash_snapshots",
  "sales",
  "customers",
  "sale_payments",
  "sale_unpayments",
  "unit_cash_movements",
];

const PAYMENT_TABLES: TableName[] = [...COLLECTION_TABLES, "presales", "payment_approvals"];

export const collectionsQueries = {
  reasons: () =>
    queryOptions({
      queryKey: collectionsKeys.reasons(),
      queryFn: () => collectionsRepository.listUnpaymentReasons(),
      meta: { tables: ["unpayment_reasons"] },
    }),
  payment: (saleId: string) =>
    queryOptions({
      queryKey: collectionsKeys.payment(saleId),
      queryFn: () => collectionsRepository.getPaymentSale(saleId),
      meta: { tables: PAYMENT_TABLES },
    }),
  list: (query: CollectionQuery) =>
    infiniteQueryOptions({
      queryKey: collectionsKeys.list(query),
      queryFn: ({ pageParam }) => collectionsRepository.listCollections(query, pageParam),
      initialPageParam: 0,
      getNextPageParam: (page) => page.nextOffset,
      meta: { tables: COLLECTION_TABLES },
    }),
  counts: (search: string, unscheduled: boolean) =>
    queryOptions({
      queryKey: collectionsKeys.counts(search, unscheduled),
      queryFn: () => collectionsRepository.countCollections(search, unscheduled),
      meta: { tables: COLLECTION_TABLES },
    }),
};

/** Pages of the route for a search and chips. Keeps the last list on screen while a new search or chip loads. */
export function useCollections(query: CollectionQuery) {
  const isFocused = useIsFocused();
  return useInfiniteQuery({ ...collectionsQueries.list(query), subscribed: isFocused, placeholderData: keepPreviousData });
}

/** The chips' counts: they follow the search and "No programados", not the other chips. */
export function useCollectionCounts(search: string, unscheduled: boolean) {
  const isFocused = useIsFocused();
  return useQuery({ ...collectionsQueries.counts(search, unscheduled), subscribed: isFocused, placeholderData: keepPreviousData });
}

/** A loan for its pay screen, or `null` if it doesn't exist. */
export function usePaymentSale(saleId: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...collectionsQueries.payment(saleId), subscribed: isFocused });
}

/** Local writes: no invalidation here, the write's change event does it. */
export function useRegisterPayment() {
  return useMutation({ mutationFn: (input: PaymentInput) => collectionsRepository.registerPayment(input) });
}

export function useRequestApproval() {
  return useMutation({ mutationFn: (request: ApprovalRequest) => collectionsRepository.requestApproval(request) });
}

/** The active reasons for a missed payment. */
export function useUnpaymentReasons() {
  const isFocused = useIsFocused();
  return useQuery({ ...collectionsQueries.reasons(), subscribed: isFocused });
}

export function useRegisterUnpayment() {
  return useMutation({ mutationFn: (input: UnpaymentInput) => collectionsRepository.registerUnpayment(input) });
}
