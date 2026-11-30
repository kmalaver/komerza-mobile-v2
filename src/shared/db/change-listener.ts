import { invalidateTables } from "@/shared/data/invalidate-tables";

import { powersync } from "./database";
import { toPublicTableNames } from "./table-names";

/**
 * The one app-wide bridge from the local DB to React Query: any change, a
 * local write or a synced download, marks the queries reading those tables
 * stale (see invalidateTables). Returns the dispose function.
 */
export function startChangeListener(): () => void {
  return powersync.onChangeWithCallback(
    { onChange: (event) => invalidateTables(toPublicTableNames(event.changedTables)) },
    { throttleMs: 100 },
  );
}
