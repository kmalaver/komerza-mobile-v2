/**
 * Customers as the app works with them: camelCase, "YYYY-MM-DD" dates. The
 * repository maps DB rows to these. Picking a customer for a loan lives in
 * the sales feature; this feature registers them.
 */

export type DocumentType = {
  id: string;
  /** Stable code (CC, CE, PP…), translated when known; else `name` (catalog data) shows. */
  code: string | null;
  name: string;
};

export type NewCustomer = {
  documentTypeId: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  alias: string;
  /** "YYYY-MM-DD", or null. */
  birthDate: string | null;
  email: string;
  phoneNumber: string;
  address: string;
  neighborhood: string;
  comments: string;
};

export type NewReference = {
  name: string;
  phoneNumber: string;
  email: string;
  address: string;
  comments: string;
};

/** A saved customer: what they were registered with, plus what the server assigns. */
export type Customer = NewCustomer & {
  id: string;
  /** Server-assigned; null until synced. */
  consecutive: number | null;
  createdAt: string | null;
  /** Fields verified with the document (server-managed): read only, never written (CUST-72). */
  lockedFields: IdentityField[];
};

/** Customer fields a verified document can give, and then lock. */
export type IdentityField = "firstName" | "lastName" | "documentNumber" | "documentTypeId" | "birthDate";

export type Reference = NewReference & { id: string };
