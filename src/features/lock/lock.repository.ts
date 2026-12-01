import { db } from "@/shared/db/database";
import { devices } from "@/shared/db/schema";

/**
 * Local check of the unlock password against the synced device row. Works
 * offline. A PIN changed on the server works once it syncs down.
 */
export interface LockRepository {
  verifyPassword(input: string): Promise<boolean>;
}

/** Exact match; no device row (not synced yet) rejects everything. */
export function matchesPassword(stored: string | null | undefined, input: string): boolean {
  return stored != null && stored === input;
}

export const lockRepository: LockRepository = {
  async verifyPassword(input) {
    const [row] = await db.select({ password: devices.password }).from(devices).limit(1);
    return matchesPassword(row?.password, input);
  },
};
