import type { ActivityItem } from "./home.types";

/** HOME-32: newest first, cut to `limit`. ISO timestamps sort as strings. */
export function latestActivity(items: ActivityItem[], limit: number): ActivityItem[] {
  return [...items].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, limit);
}
