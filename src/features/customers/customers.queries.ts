import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { customersRepository } from "./customers.repository";
import type { NewCustomer, NewReference } from "./customers.types";

/**
 * React Query layer for customers. Local data: the client defaults apply
 * (`networkMode: "always"`, `staleTime: Infinity`) and queries refresh when
 * `meta.tables` change.
 */
export const customersKeys = {
  all: ["customers"] as const,
  documentTypes: () => [...customersKeys.all, "document-types"] as const,
};

export const customersQueries = {
  documentTypes: () =>
    queryOptions({
      queryKey: customersKeys.documentTypes(),
      queryFn: () => customersRepository.listDocumentTypes(),
      meta: { tables: ["document_types", "units"] },
    }),
};

export function useDocumentTypes() {
  const isFocused = useIsFocused();
  return useQuery({ ...customersQueries.documentTypes(), subscribed: isFocused });
}

/** Local write: no invalidation here, the write's change event does it. */
export function useCreateCustomer() {
  return useMutation({
    mutationFn: ({ customer, reference }: { customer: NewCustomer; reference: NewReference | null }) =>
      customersRepository.createCustomer(customer, reference),
  });
}
