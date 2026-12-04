const INTERNAL_PREFIXES = ["ps_data_local__", "ps_data__"];

/**
 * PowerSync tables are views over internal `ps_data__<name>` /
 * `ps_data_local__<name>` tables, and change events may report either form.
 * Returns the public names, without PowerSync's own `ps_*` tables except
 * `ps_crud` (the local writes waiting to upload), which queries of pending
 * changes depend on. Pure.
 */
export function toPublicTableNames(changed: readonly string[]): string[] {
  const names = new Set<string>();
  for (const table of changed) {
    const prefix = INTERNAL_PREFIXES.find((p) => table.startsWith(p));
    if (prefix) names.add(table.slice(prefix.length));
    else if (table === "ps_crud" || !table.startsWith("ps_")) names.add(table);
  }
  return [...names];
}
