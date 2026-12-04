import { powersync } from "@/shared/db/database";

/** Local writes (PowerSync upload queue) not on the server yet. */
export async function countPendingChanges(): Promise<number> {
  const stats = await powersync.getUploadQueueStats();
  return stats.count;
}

export class PendingChangesError extends Error {
  constructor() {
    super("pending changes");
    this.name = "PendingChangesError";
  }
}
