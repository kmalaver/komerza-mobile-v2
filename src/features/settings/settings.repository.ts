import { db } from "@/shared/db/database";
import { salesAdvisors } from "@/shared/db/schema";

import type { Advisor } from "./settings.types";

/** Local reads of the advisor (one synced row). The profile is read-only on the device (PROF-15). */
export interface SettingsRepository {
  /** PROF-16: the first advisor row, or null before the first sync. */
  getAdvisor(): Promise<Advisor | null>;
}

export const settingsRepository: SettingsRepository = {
  async getAdvisor() {
    const [row] = await db.select().from(salesAdvisors).limit(1);
    if (!row) return null;
    return {
      firstName: row.first_name ?? "",
      secondName: row.second_name ?? "",
      firstLastName: row.first_last_name ?? "",
      secondLastName: row.second_last_name ?? "",
      documentNumber: row.document_number ?? "",
      phoneNumber: row.phone_number ?? "",
      email: row.email ?? "",
    };
  },
};
