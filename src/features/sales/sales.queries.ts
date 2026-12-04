import { infiniteQueryOptions, keepPreviousData, queryOptions, useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { ApiError } from "@/shared/api/api-error";
import type { TableName } from "@/shared/data/tables";
import { historyInfiniteQueryOptions, historyKeys, historyQueryOptions } from "@/shared/history/history-query";

import { salesHistoryService } from "./sales-history.service";
import { mergeCustomerHistory } from "./sales.logic";
import { salesRepository } from "./sales.repository";
import type { Sale, SaleInput, SaleQuery } from "./sales.types";

/**
 * React Query layer for loans and applications. All local data, so the
 * client defaults apply (`networkMode: "always"`, `staleTime: Infinity`):
 * everything works offline and refreshes when `meta.tables` change.
 * `upload_queue` is listed where photos show, because a file's local copy
 * comes from it.
 */
export const salesKeys = {
  all: ["sales"] as const,
  unit: () => [...salesKeys.all, "unit"] as const,
  list: (query: SaleQuery) => [...salesKeys.all, "list", query] as const,
  counts: () => [...salesKeys.all, "counts"] as const,
  detail: (id: string) => [...salesKeys.all, "detail", id] as const,
  customerSales: (customerId: string) => [...salesKeys.all, "customer-sales", customerId] as const,
  customers: () => [...salesKeys.all, "customers"] as const,
  customer: (id: string) => [...salesKeys.all, "customer", id] as const,
  loanState: (customerId: string) => [...salesKeys.all, "loan-state", customerId] as const,
  presales: () => [...salesKeys.all, "presales"] as const,
  presale: (id: string) => [...salesKeys.all, "presale", id] as const,
};

const SALE_TABLES: TableName[] = ["units", "unit_cash", "sales", "customers", "sale_payments", "sale_unpayments"];

export const salesQueries = {
  unit: () =>
    queryOptions({
      queryKey: salesKeys.unit(),
      queryFn: () => salesRepository.getUnit(),
      meta: { tables: ["units"] },
    }),
  list: (query: SaleQuery) =>
    infiniteQueryOptions({
      queryKey: salesKeys.list(query),
      queryFn: ({ pageParam }) => salesRepository.listSales(query, pageParam),
      initialPageParam: 0,
      getNextPageParam: (page) => page.nextOffset,
      meta: { tables: [...SALE_TABLES, "unit_cash_movements"] },
    }),
  counts: () =>
    queryOptions({
      queryKey: salesKeys.counts(),
      queryFn: () => salesRepository.countSales(),
      meta: { tables: ["unit_cash", "sales", "sale_payments", "unit_cash_movements"] },
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: salesKeys.detail(id),
      queryFn: () => salesRepository.getSale(id),
      meta: { tables: [...SALE_TABLES, "unpayment_reasons", "sale_files", "upload_queue"] },
    }),
  customerSales: (customerId: string) =>
    queryOptions({
      queryKey: salesKeys.customerSales(customerId),
      queryFn: () => salesRepository.listCustomerSales(customerId),
      meta: { tables: SALE_TABLES },
    }),
  customers: () =>
    queryOptions({
      queryKey: salesKeys.customers(),
      queryFn: () => salesRepository.listCustomers(),
      meta: { tables: ["customers", "sales"] },
    }),
  customer: (id: string) =>
    queryOptions({
      queryKey: salesKeys.customer(id),
      queryFn: () => salesRepository.getCustomer(id),
      meta: { tables: ["customers"] },
    }),
  loanState: (customerId: string) =>
    queryOptions({
      queryKey: salesKeys.loanState(customerId),
      queryFn: () => salesRepository.getCustomerLoanState(customerId),
      meta: { tables: ["unit_cash", "sales", "presales"] },
    }),
  presales: () =>
    queryOptions({
      queryKey: salesKeys.presales(),
      queryFn: () => salesRepository.listPresales(),
      meta: { tables: ["presales", "customers", "sales"] },
    }),
  presale: (id: string) =>
    queryOptions({
      queryKey: salesKeys.presale(id),
      queryFn: () => salesRepository.getPresale(id),
      meta: { tables: ["presales", "customers", "sales", "presale_files", "upload_queue"] },
    }),
};

/** Loans the device no longer syncs, from the server (cached, see history-query.ts). */
export const salesHistoryQueries = {
  customerSales: (customerId: string, enabled: boolean) =>
    historyInfiniteQueryOptions({
      key: [...historyKeys.all, "customer-sales", customerId],
      fetchPage: (cursor) => salesHistoryService.fetchCustomerSales(customerId, cursor),
      enabled,
    }),
  sale: (id: string, enabled: boolean) =>
    historyQueryOptions({
      key: [...historyKeys.all, "sale", id],
      fetch: () => salesHistoryService.fetchSale(id),
      enabled,
    }),
};

/** The unit's loan settings (frequencies, limits, semaphore thresholds). */
export function useSalesUnit() {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.unit(), subscribed: isFocused });
}

/**
 * Pages of loans for a search and chips. Stops observing while its screen is
 * unfocused; refreshes on return if stale. Keeps the last list on screen
 * while a new search or chip loads.
 */
export function useSales(query: SaleQuery) {
  const isFocused = useIsFocused();
  return useInfiniteQuery({ ...salesQueries.list(query), subscribed: isFocused, placeholderData: keepPreviousData });
}

/** The chips' counts; they don't follow the search. */
export function useSaleCounts() {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.counts(), subscribed: isFocused, placeholderData: keepPreviousData });
}

/** One loan, or `null` if it doesn't exist (e.g. removed by a sync). */
export function useSale(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.detail(id), subscribed: isFocused });
}

/** The customer's loans, newest first. */
export function useCustomerSales(customerId: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.customerSales(customerId), subscribed: isFocused });
}

/**
 * How the server's part of a list or a loan stands:
 * - offline: no copy on the device and no connection to ask.
 * - more: older loans the user can ask for ("Ver más").
 */
export type HistoryState = "loading" | "offline" | "error" | "more" | "done";

/**
 * CUST-64: the customer's loans on the device plus the older ones the server
 * keeps, newest first. The server's first page is cached; the device's loans
 * show even when the server can't be reached.
 */
export function useCustomerHistory(customerId: string, { enabled }: { enabled: boolean }) {
  const isFocused = useIsFocused();
  const local = useCustomerSales(customerId);
  // only while the history shows: no request (nor cache read) for a customer opened for something else
  const remote = useInfiniteQuery({ ...salesHistoryQueries.customerSales(customerId, enabled), subscribed: isFocused });
  const remoteItems = remote.data?.pages.flatMap((page) => page.items) ?? [];

  let state: HistoryState = "done";
  if (remote.isFetchingNextPage) state = "loading";
  else if (remote.data === undefined) {
    if (remote.fetchStatus === "paused") state = "offline";
    else if (remote.isError) state = "error";
    else state = "loading";
  } else if (remote.hasNextPage) state = "more";

  return {
    items: local.data ? mergeCustomerHistory(local.data, remoteItems) : undefined,
    isPending: local.isPending,
    state,
    loadMore: () => remote.fetchNextPage(),
    // refetch() ignores `enabled`, hence the check
    refetch: () => Promise.all([local.refetch(), enabled ? remote.refetch() : null]),
  };
}

export type SaleOrHistory =
  | { state: "loading"; sale: null }
  | { state: "error"; sale: null }
  | { state: "notFound"; sale: null }
  | { state: "offline"; sale: null }
  | { state: "ready"; sale: Sale };

/**
 * One loan: the device's, or the server's history when the device no longer
 * has it (finished long ago). The server is only asked in that case.
 */
export function useSaleOrHistory(id: string): SaleOrHistory & { refetch: () => Promise<unknown> } {
  const isFocused = useIsFocused();
  const local = useSale(id);
  const remote = useQuery({ ...salesHistoryQueries.sale(id, local.data === null), subscribed: isFocused });

  const refetch = () => (local.data === null ? remote.refetch() : local.refetch());
  if (local.isPending) return { state: "loading", sale: null, refetch };
  if (local.isError) return { state: "error", sale: null, refetch };
  if (local.data) return { state: "ready", sale: local.data, refetch };
  if (remote.data) return { state: "ready", sale: remote.data, refetch };
  if (remote.error instanceof ApiError && remote.error.status === 404) return { state: "notFound", sale: null, refetch };
  if (remote.isError) return { state: "error", sale: null, refetch };
  if (remote.fetchStatus === "paused") return { state: "offline", sale: null, refetch };
  return { state: "loading", sale: null, refetch };
}

export function useCustomers() {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.customers(), subscribed: isFocused });
}

export function useCustomer(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.customer(id), subscribed: isFocused });
}

/** Whether the customer can get a loan or an application now. */
export function useCustomerLoanState(customerId: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.loanState(customerId), subscribed: isFocused });
}

export function usePresales() {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.presales(), subscribed: isFocused });
}

export function usePresale(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.presale(id), subscribed: isFocused });
}

/** Local writes: no invalidation here, the write's change event does it. */
export function useCreateSale() {
  return useMutation({ mutationFn: (input: SaleInput) => salesRepository.createSale(input) });
}

export function useUpdateSale() {
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SaleInput }) => salesRepository.updateSale(id, input),
  });
}

export function useCreatePresale() {
  return useMutation({ mutationFn: (input: SaleInput) => salesRepository.createPresale(input) });
}
