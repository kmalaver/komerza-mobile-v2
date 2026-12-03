import type { GeoRecord } from "@/features/geolocation/geo.rules";
import type { PaymentFrequency, SaleListItem } from "@/features/sales/sales.types";

/**
 * The collection route: the loans the collector visits in the open cash
 * (docs/features/collections.md). Same camelCase / codes / ISO dates
 * boundary as `sales.types.ts`.
 */

/** COLL-05 */
export const COLLECTION_STATUSES = ["pending", "paid", "unpaid", "cancelled"] as const;
export type CollectionStatus = (typeof COLLECTION_STATUSES)[number];

/** A loan of the route, as its card shows it. */
export type CollectionItem = SaleListItem & {
  collectionStatus: CollectionStatus;
  /** COLL-06: paid in the open cash. */
  paidInCash: number;
  /** COLL-08, 2 decimals. */
  pendingInstallments: number;
  /** COLL-10: in the cash's snapshot of loans to visit. */
  scheduled: boolean;
};

/** COLL-13: OR inside a group, AND between groups; an empty group doesn't filter. */
export type CollectionFilters = {
  statuses: CollectionStatus[];
  frequencies: PaymentFrequency[];
  /** COLL-16/17: loans outside the route. */
  unscheduled: boolean;
};

/** What the route list asks for; filtering happens in the DB. */
export type CollectionQuery = { search: string; filters: CollectionFilters };

export type CollectionsPage = { items: CollectionItem[]; /** Where the next page starts; null at the end. */ nextOffset: number | null };

/** COLL-18: over the searched set, ignoring the status and frequency chips. */
export type CollectionCounts = {
  statuses: Record<CollectionStatus, number>;
  frequencies: Record<PaymentFrequency, number>;
  unscheduled: number;
};

/** COLL-36: why a finished loan can't take payments or missed payments. */
export type PaymentLock = "renewed" | "pendingApplication";

/** A payment approval request ("llave") for a loan of the open cash; used or rejected ones aren't listed. */
export type PaymentApproval = {
  id: string;
  status: "pending" | "approved";
  /** Set by the office when it approves. */
  code: string | null;
  amount: number;
  count: number;
};

/** A loan with what its pay and missed-payment screens need. */
export type PaymentSale = {
  sale: SaleListItem;
  /** COLL-06 */
  paidInCash: number;
  /** COLL-38: the unit's installment limit for the loan's frequency; 0 = none. */
  maxPaymentLimit: number;
  lock: PaymentLock | null;
  approvals: PaymentApproval[];
};

/** What the pay screen saves. */
export type PaymentInput = {
  saleId: string;
  amount: number;
  method: "cash" | "electronic";
  /** The approval code, when the payment needs one. */
  approvalKey: string | null;
  /** Compressed local photos to upload. */
  newPhotos: string[];
  /** Where it was made, when the policy asks (null: mode off). */
  geo: GeoRecord | null;
};

export type ApprovalRequest = { saleId: string; count: number; amount: number };

/** COLL-53: an active reason for not collecting. */
export type UnpaymentReason = { id: string; name: string };

/** What the missed-payment screen saves. */
export type UnpaymentInput = {
  saleId: string;
  reasonId: string;
  comments: string;
  /** Where it was made, when the policy asks (null: mode off). */
  geo: GeoRecord | null;
};
