import { asc, eq, isNull, or } from "drizzle-orm";
import { uuidv7 } from "uuidv7";

import { LocalWriteError } from "@/shared/data/local-write-error";
import { db } from "@/shared/db/database";
import { customerReferences, customers, documentTypes, units } from "@/shared/db/schema";
import { getT } from "@/shared/i18n";

import type { DocumentType, NewCustomer, NewReference } from "./customers.types";

/**
 * Customers in the synced local DB. Writes upload through PowerSync
 * (komerza-api `upload_v2_tables.go`); the server sets org and unit and
 * assigns the consecutive (the client ID).
 *
 * - Speaks app types; rows are mapped here.
 * - New ids are UUIDv7; a customer and its reference go in one transaction.
 * - No invalidation: the DB change listener does it.
 */
export interface CustomersRepository {
  /** CUST-10: the unit's country's types plus those of no country, by name. */
  listDocumentTypes(): Promise<DocumentType[]>;
  /** CUST-30..37. Refuses a document another local customer already has. */
  createCustomer(customer: NewCustomer, reference: NewReference | null): Promise<{ id: string }>;
}

export const customersRepository: CustomersRepository = {
  async listDocumentTypes() {
    const [unit] = await db.select({ countryId: units.country_id }).from(units).limit(1);
    const country = unit?.countryId ?? null;
    const rows = await db
      .select({ id: documentTypes.id, code: documentTypes.code, name: documentTypes.name })
      .from(documentTypes)
      .where(
        country === null
          ? isNull(documentTypes.country_id)
          : or(isNull(documentTypes.country_id), eq(documentTypes.country_id, country)),
      )
      .orderBy(asc(documentTypes.name));
    return rows.map((row) => ({ id: row.id, code: row.code, name: row.name ?? row.code ?? "" }));
  },

  async createCustomer(customer, reference) {
    const documentNumber = customer.documentNumber.trim();
    if (!documentNumber) {
      throw new LocalWriteError("customer.document_required", getT().customers.validation.documentNumberRequired);
    }
    const [unit] = await db.select({ cityId: units.city_id }).from(units).limit(1);
    const id = uuidv7();
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      // CUST-31: exact match, only against the customers on this device.
      const [taken] = await tx
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.document_number, documentNumber))
        .limit(1);
      if (taken) throw new LocalWriteError(DOCUMENT_TAKEN, getT().customers.errors.documentTaken);

      await tx.insert(customers).values({
        id,
        document_type_id: customer.documentTypeId,
        document_number: documentNumber,
        first_name: customer.firstName,
        last_name: customer.lastName,
        alias: customer.alias,
        birth_date: customer.birthDate,
        email: customer.email,
        phone_number: customer.phoneNumber,
        city_id: unit?.cityId ?? null,
        neighborhood: customer.neighborhood,
        address: customer.address,
        comments: customer.comments,
        is_active: 1,
        created_at: now,
        updated_at: now,
      });
      if (reference) {
        await tx.insert(customerReferences).values({
          id: uuidv7(),
          customer_id: id,
          name: reference.name,
          email: reference.email,
          phone_number: reference.phoneNumber,
          address: reference.address,
          comments: reference.comments,
          created_at: now,
          updated_at: now,
        });
      }
    });
    return { id };
  },
};

/** LocalWriteError code of a duplicate document; the form shows it on the field. */
export const DOCUMENT_TAKEN = "customer.document_taken";
