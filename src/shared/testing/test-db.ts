/// <reference types="node" />
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { DatabaseSync } from "node:sqlite";

import { drizzleSchema } from "@/shared/db/schema";

/**
 * A real SQLite (Node's built-in, in memory) behind the same Drizzle schema as
 * the app, so repository tests run the actual SQL. Jest has no PowerSync:
 * tests mock `@/shared/db/database` with `testDb` and
 * `@powersync/drizzle-driver` (an ES module that `schema.ts` imports).
 *
 *   jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
 *   jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));
 *
 * It isn't PowerSync: sync and the server's rules are out of reach here.
 */
const sqlite = new DatabaseSync(":memory:");

const tables = Object.values(drizzleSchema).map((entry) =>
  getTableConfig(("tableDefinition" in entry ? entry.tableDefinition : entry) as Parameters<typeof getTableConfig>[0]),
);

// Built from the schema, so tables never drift from the app's.
for (const { name, columns } of tables) {
  const defs = columns.map((c) => `"${c.name}" ${c.getSQLType()}${c.primary ? " primary key" : ""}${c.notNull ? " not null" : ""}`);
  sqlite.exec(`create table "${name}" (${defs.join(", ")})`);
}

export const testDb = drizzle(
  async (query, params, method) => {
    const statement = sqlite.prepare(query);
    statement.setReturnArrays(true);
    const args = params as (string | number | null)[];
    if (method === "run") {
      statement.run(...args);
      return { rows: [] };
    }
    const rows = statement.all(...args) as unknown as unknown[][]; // arrays, via setReturnArrays
    return { rows: method === "get" ? (rows[0] as unknown[]) : rows };
  },
  { schema: drizzleSchema },
);

/** Empties every table; call in `beforeEach`. */
export function resetTestDb() {
  for (const { name } of tables) sqlite.exec(`delete from "${name}"`);
}
