import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import type { TableName } from "@/shared/data/tables";

import { salesRepository } from "./sales.repository";
import type { SaleInput } from "./sales.types";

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
  list: () => [...salesKeys.all, "list"] as const,
  detail: (id: string) => [...salesKeys.all, "detail", id] as const,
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
  list: () =>
    queryOptions({
      queryKey: salesKeys.list(),
      queryFn: () => salesRepository.listCashSales(),
      meta: { tables: [...SALE_TABLES, "unit_cash_movements"] },
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: salesKeys.detail(id),
      queryFn: () => salesRepository.getSale(id),
      meta: { tables: [...SALE_TABLES, "unpayment_reasons", "sale_files", "upload_queue"] },
    }),
  customers: () =>
    queryOptions({
      queryKey: salesKeys.customers(),
      queryFn: () => salesRepository.listCustomers(),
      meta: { tables: ["customers"] },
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

/** The unit's loan settings (frequencies, limits, semaphore thresholds). */
export function useSalesUnit() {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.unit(), subscribed: isFocused });
}

/** Loans of the open cash. Stops observing while its screen is unfocused; refreshes on return if stale. */
export function useSales() {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.list(), subscribed: isFocused });
}

/** One loan, or `null` if it doesn't exist (e.g. removed by a sync). */
export function useSale(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...salesQueries.detail(id), subscribed: isFocused });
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
