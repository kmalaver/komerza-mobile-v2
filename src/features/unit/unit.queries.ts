import { queryOptions, useQuery } from "@tanstack/react-query";

import { unitRepository } from "./unit.repository";

export const unitKeys = {
  all: ["unit"] as const,
};

export const unitQueries = {
  get: () =>
    queryOptions({
      queryKey: unitKeys.all,
      queryFn: () => unitRepository.get(),
      meta: { tables: ["units"] },
    }),
};

export function useUnit() {
  return useQuery(unitQueries.get());
}
