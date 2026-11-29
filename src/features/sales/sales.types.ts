import type { PaymentFrequency } from "./new-sale-schema";

/**
 * A loan as the app works with it: camelCase, codes instead of labels, dates
 * as "YYYY-MM-DD" / ISO strings. Repositories map DB rows (snake_case,
 * 0/1 integers, JSON text) to these, so nothing above them sees the DB shape.
 *
 * Code keeps the name `sale`; the user sees "Crédito / Loan" (see GLOSSARY).
 */
export type Sale = {
  id: string;
  customerName: string;
  documentNumber: string;
  phone: string | undefined;
  cityId: number | null;
  amount: number;
  installments: number;
  frequency: PaymentFrequency;
  /** "YYYY-MM-DD" */
  firstPaymentDate: string;
  /** ISO timestamp */
  createdAt: string;
};

/** What a list row needs; list queries select only these columns. */
export type SaleListItem = Pick<
  Sale,
  "id" | "customerName" | "amount" | "installments" | "frequency" | "createdAt"
>;
