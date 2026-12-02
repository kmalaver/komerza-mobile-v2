import { isNull } from "drizzle-orm";

import { db } from "@/shared/db/database";
import { units, unitCash } from "@/shared/db/schema";

import type { Cash } from "./cash.types";

/**
 * Local reads of the cash box. Only the unit's last cash syncs (v2_device),
 * open or closed, so "current" is that row while it has no closed_at. It's
 * kept while closed so a reopen needs no download. It's never written locally:
 * opening and closing go through the API (cash.service.ts) and the result
 * comes back through sync.
 */
export interface CashRepository {
  /** The open cash, or null when it's closed. */
  getCurrent(): Promise<Cash | null>;
  /** Whether the device may open the cash itself (`units.auto_open_cash`). */
  canAutoOpen(): Promise<boolean>;
}

export const cashRepository: CashRepository = {
  async getCurrent() {
    const [row] = await db.select().from(unitCash).where(isNull(unitCash.closed_at)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      cashNumber: row.cash_number,
      businessDate: row.business_date,
      openedAt: row.opened_at,
      initialAmount: row.initial_amount ?? 0,
    };
  },
  async canAutoOpen() {
    const [row] = await db.select({ autoOpen: units.auto_open_cash }).from(units).limit(1);
    return row?.autoOpen === 1;
  },
};
