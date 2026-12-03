import type { CollectionFilters } from "./collections.types";

/** COLL-11 */
export const DEFAULT_COLLECTION_FILTERS: CollectionFilters = { statuses: ["pending"], frequencies: [], unscheduled: false };

export function isDefaultCollectionFilters({ statuses, frequencies, unscheduled }: CollectionFilters): boolean {
  return statuses.length === 1 && statuses[0] === "pending" && frequencies.length === 0 && !unscheduled;
}

/** How many groups of the sheet are filtering, for the filter button's badge. */
export function activeFilterCount({ statuses, frequencies, unscheduled }: CollectionFilters): number {
  return statuses.length + frequencies.length + (unscheduled ? 1 : 0);
}

/** COLL-15: toggles `value`'s membership, keeping the list's order stable. */
export function toggle<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export const PAYMENT_MODES = ["quote", "other", "total"] as const;
/** COLL-28..31: one or more installments, a free amount, or everything allowed. */
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export const PAYMENT_METHODS = ["cash", "electronic"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** COLL-25: what's owed plus what this cash already took (a new payment replaces it, COLL-45). */
export function allowedPayment({ total, paid, paidInCash }: { total: number; paid: number; paidInCash: number }): number {
  return Math.max(0, total - paid) + paidInCash;
}

/** COLL-26: installments an allowed amount spans; at least 1, and 1 when the loan has no installment value. */
export function installmentsSpanned(amount: number, installmentAmount: number): number {
  if (installmentAmount <= 0) return 1;
  return Math.max(1, Math.ceil(amount / installmentAmount));
}

/** COLL-28: `count` installments, never more than allowed. */
export function quoteAmount(count: number, installmentAmount: number, allowed: number): number {
  return Math.min(count * installmentAmount, allowed);
}

/** What the pay screen's inputs come to (COLL-28..31): the amount and the installments it covers. */
export function paymentFigures(
  { mode, installments, otherAmount }: { mode: PaymentMode; installments: number; otherAmount?: number },
  { allowed, installmentAmount }: { allowed: number; installmentAmount: number },
): { amount: number; count: number } {
  if (mode === "total") return { amount: allowed, count: installmentsSpanned(allowed, installmentAmount) };
  if (mode === "other") {
    const amount = otherAmount ?? 0;
    return { amount, count: installmentsSpanned(amount, installmentAmount) };
  }
  // COLL-29: between 1 and what the loan still spans.
  const count = Math.min(Math.max(1, installments || 1), installmentsSpanned(allowed, installmentAmount));
  return { amount: quoteAmount(count, installmentAmount, allowed), count };
}

/** COLL-38: whether covering `count` installments needs an approval code. `limit` 0 = no limit. */
export function needsApproval(count: number, limit: number): boolean {
  return limit > 0 && count > limit;
}

/** COLL-40/41/43: how near an approval's amount must be to a payment's. */
export const APPROVAL_LOOKUP_TOLERANCE = 0.1;
export const APPROVAL_USE_TOLERANCE = 1;
