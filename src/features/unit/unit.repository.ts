import { db } from "@/shared/db/database";
import { units } from "@/shared/db/schema";

import type { Unit } from "./unit.types";

/** Local reads of the device's unit (one row, synced, read-only on the device). */
export interface UnitRepository {
  /** The unit, or null before the first sync. */
  get(): Promise<Unit | null>;
}

export const unitRepository: UnitRepository = {
  async get() {
    const [row] = await db
      .select({
        unitNumber: units.unit_number,
        name: units.name,
        loanLimit: units.sales_limit,
        dailyExpenseLimit: units.daily_spending_amount_limit,
        dailyExpenseCountLimit: units.daily_spending_quantity_limit,
      })
      .from(units)
      .limit(1);
    return row ?? null;
  },
};
