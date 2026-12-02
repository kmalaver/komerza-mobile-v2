import { normalizeSearch } from "@/shared/normalize-search";

import { daysBetween, PERIOD_DAYS } from "./installments";
import {
  PAYMENT_FREQUENCIES,
  type FrequencyConfig,
  type HistoryEntry,
  type PaymentFrequency,
  type SaleCustomer,
  type SaleListItem,
  type SalesUnit,
  type SaleStatus,
  type Semaphore,
} from "./sales.types";

/** SALE-32: the largest loan anyone can make, whatever the unit's limit. */
export const MAX_LOAN_AMOUNT = 999_999_999;

export function isPaymentFrequency(value: unknown): value is PaymentFrequency {
  return PAYMENT_FREQUENCIES.includes(value as PaymentFrequency);
}

/** Unknown stored frequencies behave as daily (SALE-62). */
export function toFrequency(value: string | null): PaymentFrequency {
  return isPaymentFrequency(value) ? value : "daily";
}

/** `units.payment_frequencies_config` (JSON text); bad JSON = none enabled. */
export function parseFrequencies(json: string | null): SalesUnit["frequencies"] {
  if (!json) return {};
  try {
    const raw = JSON.parse(json) as Record<string, Record<string, unknown> | undefined>;
    const out: SalesUnit["frequencies"] = {};
    for (const frequency of PAYMENT_FREQUENCIES) {
      const config = raw?.[frequency];
      if (!config) continue;
      out[frequency] = {
        enabled: config.enabled === true,
        interestRate: Number(config.interest_rate) || 0,
        allowModifyInterest: config.allow_modify_interest === true,
        installmentsCount: Number(config.installments_count) || 0,
        allowModifyInstallments: config.allow_modify_installments === true,
      };
    }
    return out;
  } catch {
    return {};
  }
}

/** SALE-22: enabled frequencies, in the fixed order. */
export function enabledFrequencies(unit: Pick<SalesUnit, "frequencies">): PaymentFrequency[] {
  return PAYMENT_FREQUENCIES.filter((frequency) => unit.frequencies[frequency]?.enabled);
}

/** SALE-47: amount plus interest. */
export function totalWithInterest(amount: number, interestRate: number): number {
  return amount + (amount * interestRate) / 100;
}

/** SALE-16/29/70: value of one installment, 2 decimals. */
export function installmentValue(total: number, installments: number): number {
  return round2(total / (installments || 1));
}

/** SALE-71: installments still to pay, 2 decimals (partial payments leave fractions). */
export function pendingInstallments(total: number, paid: number, installments: number): number {
  if (installments <= 0 || total <= 0) return 0;
  return Math.max(0, round2(installments - paid / (total / installments)));
}

/** SALE-15 */
export function saleStatus({
  finishedAt,
  isActive,
  paid,
  total,
}: {
  finishedAt: string | null;
  isActive: boolean;
  paid: number;
  total: number;
}): SaleStatus {
  if (finishedAt) return "paidOff";
  if (!isActive) return "void";
  if (paid > 0 && paid < total) return "activeWithPayment";
  return "active";
}

/**
 * SALE-63..67, with the server's formula (komerza-api `semaphore.go`):
 * diff = whole installments paid − installments due by the cutoff + grace.
 * - cutoff: today, or the day it was paid off (its count freezes then).
 * - past the last date, each further period counts as one more due.
 * - grace: +1 for an unfinished daily loan with something already due and no
 *   payment or missed payment today (the collector hasn't come by yet).
 * A paid-off loan with a stored diff uses it; one without dates has none.
 */
export function computeSemaphore({
  frequency,
  schedule,
  paid,
  total,
  installments,
  finishedOn,
  storedDiff,
  hadActivityToday,
  today,
  unit,
}: {
  frequency: PaymentFrequency;
  /** "YYYY-MM-DD", ascending. */
  schedule: readonly string[];
  paid: number;
  total: number;
  installments: number;
  /** Day it was paid off, in the unit's time zone. */
  finishedOn: string | null;
  storedDiff: number | null;
  hadActivityToday: boolean;
  /** In the unit's time zone. */
  today: string;
  unit: Pick<SalesUnit, "advanceDays" | "nearLateDays" | "lateDays">;
}): Semaphore | null {
  let diff: number;
  if (finishedOn !== null && storedDiff !== null) {
    diff = storedDiff;
  } else if (schedule.length === 0) {
    return null;
  } else {
    const perInstallment = installments > 0 ? total / installments : 0;
    const paidCount = perInstallment > 0 ? Math.floor(paid / perInstallment) : 0;
    const cutoff = finishedOn !== null && finishedOn < today ? finishedOn : today;
    const last = schedule[schedule.length - 1];
    const overdue = Math.max(0, Math.floor(daysBetween(last, cutoff) / PERIOD_DAYS[frequency]));
    const expected = schedule.filter((date) => date <= cutoff).length + overdue;
    const grace = finishedOn === null && frequency === "daily" && schedule[0] <= today && !hadActivityToday ? 1 : 0;
    diff = paidCount - expected + grace;
  }
  return { status: semaphoreStatus(diff, unit), diff };
}

function semaphoreStatus(diff: number, unit: Pick<SalesUnit, "advanceDays" | "nearLateDays" | "lateDays">) {
  if (unit.advanceDays > 0 && diff >= unit.advanceDays) return "advanced" as const;
  const lag = -diff;
  if (lag >= unit.lateDays) return "late" as const;
  if (lag >= unit.nearLateDays) return "nearLate" as const;
  return "onTime" as const;
}

/** SALE-74: installments behind, never negative. */
export function lateInstallments(semaphore: Semaphore | null): number {
  return semaphore && semaphore.diff < 0 ? -semaphore.diff : 0;
}

export type DirectSaleReason =
  | { code: "amountPositive" }
  | { code: "amountMax"; max: number }
  | { code: "frequencyDisabled"; frequency: PaymentFrequency }
  | { code: "installmentsPositive" }
  | { code: "installmentsFixed"; installments: number }
  | { code: "interestNonNegative" }
  | { code: "interestFixed"; rate: number };

/**
 * SALE-32: why these terms can't be a direct loan (only an application).
 * Empty = eligible. The server doesn't check these: the device is the gate.
 */
export function directSaleReasons(
  input: { amount: number; interestRate: number; installments: number; frequency: PaymentFrequency },
  unit: Pick<SalesUnit, "loanLimit" | "frequencies">,
): DirectSaleReason[] {
  const reasons: DirectSaleReason[] = [];
  // SALE-33: whole installments.
  const installments = Math.trunc(input.installments);
  if (input.amount <= 0) reasons.push({ code: "amountPositive" });
  if (input.amount > MAX_LOAN_AMOUNT) reasons.push({ code: "amountMax", max: MAX_LOAN_AMOUNT });
  if (unit.loanLimit > 0 && input.amount > unit.loanLimit) reasons.push({ code: "amountMax", max: unit.loanLimit });

  const config: FrequencyConfig | undefined = unit.frequencies[input.frequency];
  if (!config?.enabled) {
    reasons.push({ code: "frequencyDisabled", frequency: input.frequency });
    return reasons;
  }
  if (installments <= 0) reasons.push({ code: "installmentsPositive" });
  if (config.installmentsCount > 0 && !config.allowModifyInstallments && installments !== config.installmentsCount) {
    reasons.push({ code: "installmentsFixed", installments: config.installmentsCount });
  }
  if (config.allowModifyInterest) {
    if (input.interestRate < 0) reasons.push({ code: "interestNonNegative" });
  } else if (input.interestRate !== config.interestRate) {
    reasons.push({ code: "interestFixed", rate: config.interestRate });
  }
  return reasons;
}

/** SALE-21: "(alias) First Last", or "-". */
export function customerName(customer: Pick<SaleCustomer, "firstName" | "lastName" | "alias"> | null): string {
  if (!customer) return "-";
  const name = `${customer.firstName} ${customer.lastName}`.trim();
  if (customer.alias) return name ? `(${customer.alias}) ${name}` : `(${customer.alias})`;
  return name || "-";
}

/** SALE-84: customer consecutive, else document. */
export function customerCode(customer: Pick<SaleCustomer, "consecutive" | "documentNumber" | "id">): string {
  if (customer.consecutive !== null) return String(customer.consecutive);
  return customer.documentNumber || customer.id.slice(0, 8);
}

/** SALE-12: trimmed, accent- and case-insensitive over name, alias, document and consecutive. */
export function matchesCustomer(customer: SaleCustomer | null, search: string): boolean {
  const query = normalizeSearch(search.trim());
  if (query === "") return true;
  if (!customer) return false;
  return [
    `${customer.firstName} ${customer.lastName}`,
    customer.alias ?? "",
    customer.documentNumber ?? "",
    customer.consecutive === null ? "" : String(customer.consecutive),
  ].some((field) => normalizeSearch(field).includes(query));
}

export type ScopeFilter = "today" | "finished";
export type PaymentFilter = "withPayment" | "withoutPayment";
export type SaleFilters = { scopes: ScopeFilter[]; payments: PaymentFilter[] };

/** SALE-06 */
export const DEFAULT_SALE_FILTERS: SaleFilters = { scopes: ["today"], payments: [] };

/**
 * SALE-07..09: within a group the chips combine with OR, between groups with
 * AND. A payment chip only keeps loans made in this cash.
 */
export function filterSales(sales: readonly SaleListItem[], search: string, filters: SaleFilters): SaleListItem[] {
  return sales.filter((sale) => {
    if (!matchesCustomer(sale.customer, search)) return false;
    const { scopes, payments } = filters;
    if (
      scopes.length > 0 &&
      !((scopes.includes("today") && sale.createdInCash) || (scopes.includes("finished") && sale.finishedInCash))
    ) {
      return false;
    }
    if (payments.length > 0) {
      if (!sale.createdInCash) return false;
      const hasPayment = sale.paid > 0;
      if (!((payments.includes("withPayment") && hasPayment) || (payments.includes("withoutPayment") && !hasPayment))) {
        return false;
      }
    }
    return true;
  });
}

/** SALE-10: counts over the searched set, not the chip-filtered one. They may overlap. */
export function filterCounts(sales: readonly SaleListItem[], search: string) {
  const searched = sales.filter((sale) => matchesCustomer(sale.customer, search));
  const created = searched.filter((sale) => sale.createdInCash);
  return {
    today: created.length,
    finished: searched.filter((sale) => sale.finishedInCash).length,
    withPayment: created.filter((sale) => sale.paid > 0).length,
    withoutPayment: created.filter((sale) => sale.paid <= 0).length,
  };
}

/**
 * SALE-77..79: payments and missed payments, newest first. Each payment
 * carries what was left after it; an initial payment made with the loan comes
 * first in time.
 */
export function buildHistory({
  total,
  installments,
  createdAt,
  initialPaid,
  payments,
  missed,
}: {
  total: number;
  installments: number;
  createdAt: string;
  initialPaid: number;
  payments: { id: string; amount: number; date: string }[];
  missed: { id: string; date: string; reason: string | null; comments: string | null }[];
}): HistoryEntry[] {
  const chronological = [
    ...(initialPaid > 0 ? [{ id: "initial", amount: initialPaid, date: createdAt, initial: true }] : []),
    ...[...payments].sort((a, b) => a.date.localeCompare(b.date)).map((p) => ({ ...p, initial: false })),
  ];
  const perInstallment = installments > 0 ? total / installments : 0;
  let paidSoFar = 0;
  let installmentsPaid = 0;
  const paymentEntries: HistoryEntry[] = chronological.map((payment) => {
    paidSoFar += payment.amount;
    installmentsPaid += perInstallment > 0 ? round2(payment.amount / perInstallment) : 0;
    return {
      kind: "payment",
      id: payment.id,
      amount: payment.amount,
      date: payment.date,
      initial: payment.initial,
      pendingBalance: Math.max(0, total - paidSoFar),
      pendingInstallments: Math.max(0, round2(installments - installmentsPaid)),
    };
  });
  const missedEntries: HistoryEntry[] = missed.map((entry) => ({ kind: "missed", ...entry }));
  return [...paymentEntries, ...missedEntries].sort((a, b) => b.date.localeCompare(a.date));
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}
