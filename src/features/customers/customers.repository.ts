import { and, asc, desc, eq, isNull, ne, or } from "drizzle-orm";
import { uuidv7 } from "uuidv7";

import { LocalWriteError } from "@/shared/data/local-write-error";
import { db } from "@/shared/db/database";
import { customerReferences, customers, documentTypes, units } from "@/shared/db/schema";
import { getT } from "@/shared/i18n";

import type { Customer, DocumentType, IdentityField, NewCustomer, NewReference, Reference } from "./customers.types";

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
  /**
   * CUST-30..37. Refuses a document another local customer already has.
   * `id`: one the server reserved (identity verification), else a new one (CUST-32).
   */
  createCustomer(customer: NewCustomer, reference: NewReference | null, id?: string): Promise<{ id: string }>;
  getCustomer(id: string): Promise<Customer | null>;
  /**
   * CUST-75/76: same checks as creating, except the customer's own document
   * doesn't count. Locked fields keep their value (CUST-72).
   */
  updateCustomer(id: string, customer: NewCustomer): Promise<void>;
  /** CUST-63: newest first. */
  listReferences(customerId: string): Promise<Reference[]>;
  getReference(id: string): Promise<Reference | null>;
  addReference(customerId: string, reference: NewReference): Promise<void>;
  updateReference(id: string, reference: NewReference): Promise<void>;
  /** CUST-85: removes the row. */
  deleteReference(id: string): Promise<void>;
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

  async createCustomer(customer, reference, id = uuidv7()) {
    const documentNumber = requireDocument(customer.documentNumber);
    const [unit] = await db.select({ cityId: units.city_id }).from(units).limit(1);
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      await assertDocumentFree(tx, documentNumber);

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

  async getCustomer(id) {
    const [row] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    return row ? toCustomer(row) : null;
  },

  async updateCustomer(id, customer) {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ lockedFields: customers.identity_locked_fields })
        .from(customers)
        .where(eq(customers.id, id))
        .limit(1);
      const locked = new Set(parseLockedFields(row?.lockedFields ?? null));
      const changes: Partial<typeof customers.$inferInsert> = {
        alias: customer.alias,
        email: customer.email,
        phone_number: customer.phoneNumber,
        neighborhood: customer.neighborhood,
        address: customer.address,
        comments: customer.comments,
        updated_at: new Date().toISOString(),
      };
      if (!locked.has("documentNumber")) {
        changes.document_number = requireDocument(customer.documentNumber);
        await assertDocumentFree(tx, changes.document_number, id);
      }
      if (!locked.has("documentTypeId")) changes.document_type_id = customer.documentTypeId;
      if (!locked.has("firstName")) changes.first_name = customer.firstName;
      if (!locked.has("lastName")) changes.last_name = customer.lastName;
      if (!locked.has("birthDate")) changes.birth_date = customer.birthDate;
      await tx.update(customers).set(changes).where(eq(customers.id, id));
    });
  },

  async listReferences(customerId) {
    const rows = await db
      .select()
      .from(customerReferences)
      .where(eq(customerReferences.customer_id, customerId))
      .orderBy(desc(customerReferences.created_at));
    return rows.map(toReference);
  },

  async getReference(id) {
    const [row] = await db.select().from(customerReferences).where(eq(customerReferences.id, id)).limit(1);
    return row ? toReference(row) : null;
  },

  async addReference(customerId, reference) {
    const now = new Date().toISOString();
    await db.insert(customerReferences).values({
      id: uuidv7(),
      customer_id: customerId,
      name: reference.name,
      email: reference.email,
      phone_number: reference.phoneNumber,
      address: reference.address,
      comments: reference.comments,
      created_at: now,
      updated_at: now,
    });
  },

  async updateReference(id, reference) {
    await db
      .update(customerReferences)
      .set({
        name: reference.name,
        email: reference.email,
        phone_number: reference.phoneNumber,
        address: reference.address,
        comments: reference.comments,
        updated_at: new Date().toISOString(),
      })
      .where(eq(customerReferences.id, id));
  },

  async deleteReference(id) {
    await db.delete(customerReferences).where(eq(customerReferences.id, id));
  },
};

function requireDocument(input: string): string {
  const documentNumber = input.trim();
  if (!documentNumber) {
    throw new LocalWriteError("customer.document_required", getT().customers.validation.documentNumberRequired);
  }
  return documentNumber;
}

/** CUST-31/75: exact match, only against the customers on this device; `exceptId` is the one being edited. */
async function assertDocumentFree(tx: Pick<typeof db, "select">, documentNumber: string, exceptId?: string) {
  const [taken] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(
      exceptId
        ? and(eq(customers.document_number, documentNumber), ne(customers.id, exceptId))
        : eq(customers.document_number, documentNumber),
    )
    .limit(1);
  if (taken) throw new LocalWriteError(DOCUMENT_TAKEN, getT().customers.errors.documentTaken);
}

function toCustomer(row: typeof customers.$inferSelect): Customer {
  return {
    id: row.id,
    consecutive: row.consecutive,
    createdAt: row.created_at,
    documentTypeId: row.document_type_id ?? "",
    documentNumber: row.document_number ?? "",
    firstName: row.first_name ?? "",
    lastName: row.last_name ?? "",
    alias: row.alias ?? "",
    birthDate: row.birth_date,
    email: row.email ?? "",
    phoneNumber: row.phone_number ?? "",
    address: row.address ?? "",
    neighborhood: row.neighborhood ?? "",
    comments: row.comments ?? "",
    lockedFields: parseLockedFields(row.identity_locked_fields),
  };
}

const LOCKED_COLUMNS: Record<string, IdentityField> = {
  first_name: "firstName",
  last_name: "lastName",
  document_number: "documentNumber",
  document_type_id: "documentTypeId",
  birth_date: "birthDate",
};

/** `identity_locked_fields`: comma-separated column names, set by the server. */
function parseLockedFields(csv: string | null): IdentityField[] {
  return (csv ?? "")
    .split(",")
    .map((column) => LOCKED_COLUMNS[column.trim()])
    .filter((field) => field !== undefined);
}

function toReference(row: typeof customerReferences.$inferSelect): Reference {
  return {
    id: row.id,
    name: row.name ?? "",
    phoneNumber: row.phone_number ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    comments: row.comments ?? "",
  };
}

/** LocalWriteError code of a duplicate document; the form shows it on the field. */
export const DOCUMENT_TAKEN = "customer.document_taken";
