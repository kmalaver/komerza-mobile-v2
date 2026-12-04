import type { GeoRecord } from "@/features/geolocation/geo.rules";

/**
 * Loans as the app works with them: camelCase, codes instead of labels,
 * dates as ISO strings ("YYYY-MM-DD" for calendar days). The repository maps
 * DB rows to these, so nothing above it sees the DB shape.
 *
 * Code keeps the name `sale`; the user sees "Crédito / Loan" (see GLOSSARY).
 * A `presale` is a loan application sent to the office for review.
 */

export const PAYMENT_FREQUENCIES = ["daily", "weekly", "biweekly", "monthly"] as const;
export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

/** SALE-15: how a loan shows on its card. */
export type SaleStatus = "active" | "activeWithPayment" | "paidOff" | "void";

/** SALE-66, from ahead of schedule to late. */
export type SemaphoreStatus = "advanced" | "onTime" | "nearLate" | "late";

export type Semaphore = {
  status: SemaphoreStatus;
  /** Installments ahead (> 0) or behind (< 0) the schedule. */
  diff: number;
};

/** The customer as loans show it. */
export type SaleCustomer = {
  id: string;
  firstName: string;
  lastName: string;
  alias: string | null;
  documentNumber: string | null;
  /** Server-assigned; null until synced. */
  consecutive: number | null;
};

/** What a frequency allows (`units.payment_frequencies_config`). */
export type FrequencyConfig = {
  enabled: boolean;
  interestRate: number;
  allowModifyInterest: boolean;
  /** 0 = no default. */
  installmentsCount: number;
  allowModifyInstallments: boolean;
  /** Most installments one payment can cover without an approval code (COLL-38); 0 = no limit. */
  maxPaymentLimit: number;
};

/** The unit settings loans depend on. */
export type SalesUnit = {
  /** Money; 0 = no limit. */
  loanLimit: number;
  frequencies: Partial<Record<PaymentFrequency, FrequencyConfig>>;
  /** Semaphore thresholds (installments). */
  advanceDays: number;
  nearLateDays: number;
  lateDays: number;
  /** IANA name; null = Bogota (the server's fallback). */
  timeZone: string | null;
  canEditCustomer: boolean;
};

/** A loan of the open cash, as its card shows it. */
export type SaleListItem = {
  id: string;
  consecutive: number | null;
  customer: SaleCustomer | null;
  amount: number;
  /** Amount plus interest. */
  total: number;
  paid: number;
  installments: number;
  interestRate: number;
  frequency: PaymentFrequency;
  status: SaleStatus;
  semaphore: Semaphore | null;
  /** SALE-01/03: made in the open cash, and/or paid off in it. */
  createdInCash: boolean;
  finishedInCash: boolean;
  /** SALE-81: no payments yet and not from an application. */
  editable: boolean;
  createdAt: string;
  finishedAt: string | null;
};

/** SALE-07..11 */
export type ScopeFilter = "today" | "finished";
export type PaymentFilter = "withPayment" | "withoutPayment";
/** Each group takes one chip at most; null = none picked (the cash's loans, whatever their payments). */
export type SaleFilters = { scope: ScopeFilter | null; payment: PaymentFilter | null };

/** What the loans list asks for; filtering happens in the DB. */
export type SaleQuery = { search: string; filters: SaleFilters };

export type SalesPage = { items: SaleListItem[]; /** Where the next page starts; null at the end. */ nextOffset: number | null };

/** SALE-10: the open cash's loans, ignoring the search and the chips. They may overlap. */
export type SaleCounts = { today: number; finished: number; withPayment: number; withoutPayment: number };

export type SaleFile = { id: string; uri: string };

export type HistoryEntry =
  | {
      kind: "payment";
      id: string;
      amount: number;
      date: string;
      /** SALE-79, right after this payment. */
      pendingInstallments: number;
      pendingBalance: number;
      /** SALE-78: the amount paid when the loan was made. */
      initial: boolean;
    }
  | { kind: "missed"; id: string; date: string; reason: string | null; comments: string | null };

/** One loan with everything its detail screen shows. */
export type Sale = SaleListItem & {
  customerId: string | null;
  presaleId: string | null;
  cashId: string | null;
  /** Of the open cash: its amount can still change (SALE-89). */
  inOpenCash: boolean;
  paymentDay: number | null;
  paymentStartDate: string | null;
  comments: string;
  lastPaymentDate: string | null;
  /** Installment dates, computed like the server does. */
  schedule: string[];
  history: HistoryEntry[];
  /** `removable`: added in the open cash, so the edit form may take it out (as in legacy). */
  files: (SaleFile & { removable: boolean })[];
  /** From the server's history (no longer on the device): read only. */
  remote?: boolean;
};

/** A page of the customer's loans the device no longer syncs. */
export type SaleHistoryPage = { items: SaleListItem[]; nextCursor: string | null };

/** What the loan form saves (create and edit). */
export type SaleInput = {
  customerId: string;
  amount: number;
  interestRate: number;
  installments: number;
  frequency: PaymentFrequency;
  paymentDay: number | null;
  comments: string;
  /** Compressed local photos to upload. */
  newPhotos: string[];
  /** Saved photos taken out while editing (edit only). */
  removedFileIds: string[];
  /** Where it was made, when the policy asks (null: mode off). */
  geo: GeoRecord | null;
};

/** Why a customer can't get a loan or an application right now (SALE-34, presale checks). */
export type CustomerLoanState = {
  /** An unfinished loan, or any loan made in the open cash. */
  hasActiveSale: boolean;
  hasPendingApplication: boolean;
  /** SALE-48: has had a loan before. */
  isRenewal: boolean;
};

export type ReviewStatus = "pending" | "approved" | "rejected";

/** A loan application ("Pre venta"). */
export type Presale = {
  id: string;
  consecutive: number | null;
  customer: SaleCustomer | null;
  amount: number;
  total: number;
  installments: number;
  interestRate: number;
  frequency: PaymentFrequency;
  status: ReviewStatus;
  rejectReason: string | null;
  /** The loan the office made from it, once approved and synced. */
  saleId: string | null;
  comments: string;
  createdAt: string;
};

export type PresaleDetail = Presale & { files: SaleFile[] };
