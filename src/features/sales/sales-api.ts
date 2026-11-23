import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { NewSale } from "./new-sale-schema";

export const salesKeys = {
  all: ["sales"] as const,
};

/** TODO: replace with the real call (or local DB write, if sales sync offline). */
async function createSale(_sale: NewSale): Promise<{ id: string }> {
  throw new Error("AAAAAAAAAAAA")
  // await new Promise((resolve) => setTimeout(resolve, 800));
  // return { id: String(Date.now()) };
}

export function useCreateSale() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createSale,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: salesKeys.all }),
  });
}
