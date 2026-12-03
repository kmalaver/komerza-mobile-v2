import { queryOptions, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { homeRepository } from "./home.repository";

/** HOME-32: Home lists the last 5. */
const RECENT_ACTIVITY_LIMIT = 5;

export const homeKeys = {
  all: ["home"] as const,
  recentActivity: () => [...homeKeys.all, "recent-activity"] as const,
};

export const homeQueries = {
  recentActivity: () =>
    queryOptions({
      queryKey: homeKeys.recentActivity(),
      queryFn: () => homeRepository.listRecentActivity(RECENT_ACTIVITY_LIMIT),
      meta: {
        tables: [
          "unit_cash",
          "sales",
          "customers",
          "sale_payments",
          "sale_unpayments",
          "unit_cash_movements",
          "movement_types",
        ],
      },
    }),
};

export function useRecentActivity() {
  const isFocused = useIsFocused();
  return useQuery({ ...homeQueries.recentActivity(), subscribed: isFocused });
}
