import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { operationsRepository } from "./operations.repository";
import type { MovementCategory, MovementInput } from "./operations.types";

/**
 * React Query layer for movements and expense requests. All local data, so
 * the client defaults apply (`networkMode: "always"`, `staleTime: Infinity`):
 * everything works offline and refreshes when `meta.tables` change.
 * `upload_queue` is listed where photos show, because a file's local copy
 * comes from it.
 */
export const operationsKeys = {
  all: ["operations"] as const,
  movements: () => [...operationsKeys.all, "movements"] as const,
  movement: (id: string) => [...operationsKeys.all, "movement", id] as const,
  movementTypes: (category: MovementCategory) => [...operationsKeys.all, "movement-types", category] as const,
  expenseUsage: () => [...operationsKeys.all, "expense-usage"] as const,
  requests: () => [...operationsKeys.all, "requests"] as const,
  request: (id: string) => [...operationsKeys.all, "request", id] as const,
};

export const operationsQueries = {
  movements: () =>
    queryOptions({
      queryKey: operationsKeys.movements(),
      queryFn: () => operationsRepository.listMovements(),
      meta: { tables: ["unit_cash", "unit_cash_movements", "movement_types"] },
    }),
  movement: (id: string) =>
    queryOptions({
      queryKey: operationsKeys.movement(id),
      queryFn: () => operationsRepository.getMovement(id),
      meta: { tables: ["unit_cash", "unit_cash_movements", "movement_types", "unit_cash_movement_files", "upload_queue"] },
    }),
  movementTypes: (category: MovementCategory) =>
    queryOptions({
      queryKey: operationsKeys.movementTypes(category),
      queryFn: () => operationsRepository.listMovementTypes(category),
      meta: { tables: ["movement_types", "units"] },
    }),
  expenseUsage: () =>
    queryOptions({
      queryKey: operationsKeys.expenseUsage(),
      queryFn: () => operationsRepository.getExpenseUsage(),
      meta: { tables: ["unit_cash", "unit_cash_movements", "movement_types"] },
    }),
  requests: () =>
    queryOptions({
      queryKey: operationsKeys.requests(),
      queryFn: () => operationsRepository.listExpenseRequests(),
      meta: { tables: ["unit_cash", "pre_movements", "movement_types"] },
    }),
  request: (id: string) =>
    queryOptions({
      queryKey: operationsKeys.request(id),
      queryFn: () => operationsRepository.getExpenseRequest(id),
      meta: { tables: ["unit_cash", "pre_movements", "movement_types", "pre_movement_files", "upload_queue"] },
    }),
};

export function useMovements() {
  const isFocused = useIsFocused();
  return useQuery({ ...operationsQueries.movements(), subscribed: isFocused });
}

/** One movement, or `null` if it doesn't exist (deleted, or the cash closed). */
export function useMovement(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...operationsQueries.movement(id), subscribed: isFocused });
}

export function useMovementTypes(category: MovementCategory) {
  const isFocused = useIsFocused();
  return useQuery({ ...operationsQueries.movementTypes(category), subscribed: isFocused });
}

export function useExpenseUsage() {
  const isFocused = useIsFocused();
  return useQuery({ ...operationsQueries.expenseUsage(), subscribed: isFocused });
}

export function useExpenseRequests() {
  const isFocused = useIsFocused();
  return useQuery({ ...operationsQueries.requests(), subscribed: isFocused });
}

/** Read inside a sheet, so it isn't tied to screen focus; `enabled` while the sheet is open. */
export function useExpenseRequest(id: string | null) {
  return useQuery({ ...operationsQueries.request(id ?? ""), enabled: id !== null });
}

/** Local writes: no invalidation here, the write's change event does it. */
export function useCreateMovement() {
  return useMutation({ mutationFn: (input: MovementInput) => operationsRepository.createMovement(input) });
}

export function useUpdateMovement() {
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: MovementInput }) => operationsRepository.updateMovement(id, input),
  });
}

export function useDeleteMovement() {
  return useMutation({ mutationFn: (id: string) => operationsRepository.deleteMovement(id) });
}

export function useCreateExpenseRequest() {
  return useMutation({ mutationFn: (input: MovementInput) => operationsRepository.createExpenseRequest(input) });
}
