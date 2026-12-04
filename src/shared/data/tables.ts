import type { drizzleSchema } from "@/shared/db/schema";

type Entry = (typeof drizzleSchema)[keyof typeof drizzleSchema];
type NameOf<T> = T extends { tableDefinition: { _: { name: infer N } } }
  ? N
  : T extends { _: { name: infer N } }
    ? N
    : never;

/**
 * Tables of the local DB that queries can depend on (`meta.tables`), derived
 * from the Drizzle schema so a renamed table breaks the build. Plus PowerSync's
 * `ps_crud`: the local writes not uploaded yet.
 */
export type TableName = NameOf<Entry> | "ps_crud";
