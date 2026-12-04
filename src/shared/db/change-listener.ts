import { invalidateTables } from "@/shared/data/invalidate-tables";

import { powersync } from "./database";
import { appSchema } from "./schema";
import { toPublicTableNames } from "./table-names";

/**
 * Every table queries can depend on. PowerSync only reports the tables it's
 * given (none by default), so they're listed: the schema's, plus `ps_crud`
 * (local writes waiting to upload).
 */
const WATCHED_TABLES = [...appSchema.tables.map((table) => table.name), "ps_crud"];

/**
 * The one app-wide bridge from the local DB to React Query: any change, a
 * local write or a synced download, marks the queries reading those tables
 * stale (see invalidateTables). Returns the dispose function.
 */
export function startChangeListener(): () => void {
  return powersync.onChangeWithCallback(
    { onChange: (event) => invalidateTables(toPublicTableNames(event.changedTables)) },
    { tables: WATCHED_TABLES, throttleMs: 500 },
  );
}
