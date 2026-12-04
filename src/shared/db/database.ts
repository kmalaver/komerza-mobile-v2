import { wrapPowerSyncWithDrizzle } from "@powersync/drizzle-driver";
import { PowerSyncDatabase } from "@powersync/react-native";

import { deleteAllUploads } from "@/shared/uploads/upload-files";

import { appSchema, drizzleSchema } from "./schema";

/**
 * The synced local DB. Imported only by repositories and the sync/uploads
 * infrastructure; screens go through `<feature>.queries.ts`.
 *
 * Module-scope singleton: opening is lazy inside PowerSync (first query or
 * connect), so importing this costs nothing until it's used.
 */
export const powersync = new PowerSyncDatabase({
  schema: appSchema,
  database: { dbFilename: "komerza.db" },
});

/** Drizzle over PowerSync, for typed queries in repositories. */
export const db = wrapPowerSyncWithDrizzle(powersync, { schema: drizzleSchema });

export type Db = typeof db;
/** A Drizzle transaction (`db.transaction(async (tx) => …)`). */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Wipes everything the device holds for the pairing: synced rows, pending
 * uploads (data and files). Called on unpair.
 */
export async function resetLocalData() {
  await powersync.disconnectAndClear({ clearLocal: false });
  deleteAllUploads();
}
