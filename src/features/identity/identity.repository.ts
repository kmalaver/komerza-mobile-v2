import { desc, isNotNull } from "drizzle-orm";

import { db } from "@/shared/db/database";
import { customers } from "@/shared/db/schema";

import { normalizeDocument } from "./identity.rules";

/** The customers on the device (the unit's, plus unsynced local ones); works offline. */
export const identityRepository = {
  /**
   * IDV-40: the customer with this document, compared normalized (documents
   * are stored as typed, "1.023.456"), newest first. In JS: SQLite can't
   * strip Unicode non-letters.
   */
  async findCustomerIdByDocument(normalized: string): Promise<string | null> {
    if (!normalized) return null;
    const rows = await db
      .select({ id: customers.id, documentNumber: customers.document_number })
      .from(customers)
      .where(isNotNull(customers.document_number))
      .orderBy(desc(customers.created_at));
    return rows.find((row) => normalizeDocument(row.documentNumber) === normalized)?.id ?? null;
  },
};

export type IdentityRepository = typeof identityRepository;
