import { queryClient } from "@/shared/query-client";

import type { TableName } from "./tables";

/**
 * Marks every query that reads one of `tables` (its `meta.tables`) as stale.
 * Queries on focused screens refetch now; unfocused ones (`subscribed: false`)
 * refetch when their screen is focused again.
 *
 * This is the only way local data goes stale (`staleTime: Infinity`), so
 * mutations of local data never invalidate by hand. The caller is the DB:
 * today the dummy repositories after a write; with PowerSync, one app-wide
 * `db.onChange` listener (throttled) for local writes and synced downloads.
 */
export function invalidateTables(tables: readonly string[]) {
  if (tables.length === 0) return;
  console.debug("invalaidating tables", tables)
  queryClient.invalidateQueries({
    predicate: (query) => query.meta?.tables?.some((table) => tables.includes(table)) ?? false,
  });
}

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: {
      /** Local DB tables this query reads; see invalidateTables. */
      tables?: readonly TableName[];
    };
  }
}
