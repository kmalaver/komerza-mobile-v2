import { queryOptions, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { settingsRepository } from "./settings.repository";

export const settingsKeys = {
  all: ["settings"] as const,
  advisor: () => [...settingsKeys.all, "advisor"] as const,
};

export const settingsQueries = {
  advisor: () =>
    queryOptions({
      queryKey: settingsKeys.advisor(),
      queryFn: () => settingsRepository.getAdvisor(),
      meta: { tables: ["sales_advisors"] },
    }),
};

export function useAdvisor() {
  const isFocused = useIsFocused();
  return useQuery({ ...settingsQueries.advisor(), subscribed: isFocused });
}
