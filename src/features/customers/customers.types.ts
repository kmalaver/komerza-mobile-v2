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
