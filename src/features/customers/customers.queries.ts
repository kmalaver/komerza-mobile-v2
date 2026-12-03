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
  detail: (id: string) => [...customersKeys.all, "detail", id] as const,
  references: (customerId: string) => [...customersKeys.all, "references", customerId] as const,
  reference: (id: string) => [...customersKeys.all, "reference", id] as const,
};

export const customersQueries = {
  documentTypes: () =>
    queryOptions({
      queryKey: customersKeys.documentTypes(),
      queryFn: () => customersRepository.listDocumentTypes(),
      meta: { tables: ["document_types", "units"] },
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: customersKeys.detail(id),
      queryFn: () => customersRepository.getCustomer(id),
      meta: { tables: ["customers"] },
    }),
  references: (customerId: string) =>
    queryOptions({
      queryKey: customersKeys.references(customerId),
      queryFn: () => customersRepository.listReferences(customerId),
      meta: { tables: ["customer_references"] },
    }),
  reference: (id: string) =>
    queryOptions({
      queryKey: customersKeys.reference(id),
      queryFn: () => customersRepository.getReference(id),
      meta: { tables: ["customer_references"] },
    }),
};

export function useDocumentTypes() {
  const isFocused = useIsFocused();
  return useQuery({ ...customersQueries.documentTypes(), subscribed: isFocused });
}

/** Local write: no invalidation here, the write's change event does it. */
export function useCreateCustomer() {
  return useMutation({
    mutationFn: ({ customer, reference, id }: { customer: NewCustomer; reference: NewReference | null; id?: string }) =>
      customersRepository.createCustomer(customer, reference, id),
  });
}

/** One customer, or `null` if it doesn't exist (CUST-66). */
export function useCustomer(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...customersQueries.detail(id), subscribed: isFocused });
}

export function useReferences(customerId: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...customersQueries.references(customerId), subscribed: isFocused });
}

export function useReference(id: string) {
  const isFocused = useIsFocused();
  return useQuery({ ...customersQueries.reference(id), subscribed: isFocused });
}

export function useUpdateCustomer(id: string) {
  return useMutation({ mutationFn: (customer: NewCustomer) => customersRepository.updateCustomer(id, customer) });
}

export function useAddReference(customerId: string) {
  return useMutation({ mutationFn: (reference: NewReference) => customersRepository.addReference(customerId, reference) });
}

export function useUpdateReference(id: string) {
  return useMutation({ mutationFn: (reference: NewReference) => customersRepository.updateReference(id, reference) });
}

export function useDeleteReference() {
  return useMutation({ mutationFn: (id: string) => customersRepository.deleteReference(id) });
}
