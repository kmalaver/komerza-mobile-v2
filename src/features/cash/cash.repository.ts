import { and, eq, inArray, isNotNull, isNull, notInArray, or, sql } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import { db } from "@/shared/db/database";
import {
  cashSnapshots,
  movementTypes,
  preMovements,
  presales,
  salePayments,
  sales,
  saleUnpayments,
  units,
  unitCash,
  unitCashMovements,
} from "@/shared/db/schema";

import { collectionProgress, parseSaleIds, summarizeMovementTypes } from "./cash.logic";
import type { Cash, CashCloseCheck, CashCloseSummary, CashSummary } from "./cash.types";

/**
 * Local reads of the cash box. Only the unit's last cash syncs (v2_device),
 * open or closed, so "current" is that row while it has no closed_at. It's
 * kept while closed so a reopen needs no download. It's never written locally:
 * opening and closing go through the API (cash.service.ts) and the result
 * comes back through sync.
 */
export interface CashRepository {
  /** The open cash, or null when it's closed. */
  getCurrent(): Promise<Cash | null>;
  /** Whether the device may open the cash itself (`units.auto_open_cash`). */
  canAutoOpen(): Promise<boolean>;
  /** Amounts of the open cash (HOME-20..24); zeros when there is none. */
  getSummary(): Promise<CashSummary>;
  /** What must be done before closing (legacy close_cash blockers); zeros when there is no cash. */
  getCloseCheck(): Promise<CashCloseCheck>;
  /** The close-cash screen's figures (CASH-19..29); zeros when there is no cash. */
  getCloseSummary(): Promise<CashCloseSummary>;
}

const EMPTY_SUMMARY: CashSummary = {
  currentAmount: 0,
  initialAmount: 0,
  collectedAmount: 0,
  expectedCollection: 0,
  progress: 0,
};

/** Anything not approved or rejected is still waiting for the office (OPS-39). */
const REVIEWED = ["approved", "rejected"];

export const cashRepository: CashRepository = {
  async getCurrent() {
    const [row] = await db.select().from(unitCash).where(isNull(unitCash.closed_at)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      cashNumber: row.cash_number,
      businessDate: row.business_date,
      openedAt: row.opened_at,
      initialAmount: row.initial_amount ?? 0,
    };
  },
  async canAutoOpen() {
    const [row] = await db.select({ autoOpen: units.auto_open_cash }).from(units).limit(1);
    return row?.autoOpen === 1;
  },
  async getSummary() {
    const cash = await this.getCurrent();
    if (!cash) return EMPTY_SUMMARY;

    // HOME-20: the stored final amount is ignored while open; outcomes subtract.
    const [movements] = await db
      .select({
        total: sql<number>`coalesce(sum(case when ${unitCashMovements.type} = 'outcome' then -${unitCashMovements.amount} else ${unitCashMovements.amount} end), 0)`,
      })
      .from(unitCashMovements)
      .where(eq(unitCashMovements.cash_id, cash.id));
    // HOME-23: payments whose movement is in the cash, cash or electronic only.
    const [collected] = await db
      .select({ total: sql<number>`coalesce(sum(${salePayments.amount}), 0)` })
      .from(salePayments)
      .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
      .where(and(eq(unitCashMovements.cash_id, cash.id), inArray(salePayments.payment_method, ["cash", "electronic"])));
    const [snapshot] = await db
      .select({ expected: cashSnapshots.expected_collection_amount })
      .from(cashSnapshots)
      .where(eq(cashSnapshots.cash_id, cash.id))
      .limit(1);

    const collectedAmount = collected?.total ?? 0;
    const expectedCollection = snapshot?.expected ?? 0;
    return {
      currentAmount: cash.initialAmount + (movements?.total ?? 0),
      initialAmount: cash.initialAmount,
      collectedAmount,
      expectedCollection,
      progress: collectionProgress(collectedAmount, expectedCollection),
    };
  },
  async getCloseCheck() {
    const cash = await this.getCurrent();
    if (!cash) return { expectedVisits: 0, actualVisits: 0, pendingExpenseRequests: 0, pendingLoanApplications: 0 };

    const [snapshot] = await db
      .select({ ids: cashSnapshots.expected_sales_to_collect })
      .from(cashSnapshots)
      .where(eq(cashSnapshots.cash_id, cash.id))
      .limit(1);
    const scheduled = parseSaleIds(snapshot?.ids);

    let actualVisits = 0;
    if (scheduled.length > 0) {
      const paid = await db
        .select({ id: salePayments.sale_id })
        .from(salePayments)
        .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
        .where(and(eq(unitCashMovements.cash_id, cash.id), inArray(salePayments.sale_id, scheduled)));
      const missed = await db
        .select({ id: saleUnpayments.sale_id })
        .from(saleUnpayments)
        .where(and(eq(saleUnpayments.cash_id, cash.id), inArray(saleUnpayments.sale_id, scheduled)));
      actualVisits = new Set([...paid, ...missed].map((row) => row.id)).size;
    }

    const pending = (status: AnySQLiteColumn) => or(isNull(status), notInArray(status, REVIEWED));
    const [requests] = await db
      .select({ count: sql<number>`count(*)` })
      .from(preMovements)
      .where(and(eq(preMovements.cash_id, cash.id), pending(preMovements.status)));
    const [applications] = await db
      .select({ count: sql<number>`count(*)` })
      .from(presales)
      .where(pending(presales.status));

    return {
      expectedVisits: scheduled.length,
      actualVisits,
      pendingExpenseRequests: requests?.count ?? 0,
      pendingLoanApplications: applications?.count ?? 0,
    };
  },
  async getCloseSummary() {
    const summary = await this.getSummary();
    const check = await this.getCloseCheck();
    const empty = { count: 0, amount: 0 };
    const base: CashCloseSummary = {
      ...summary,
      ...check,
      newLoans: empty,
      renewedLoans: empty,
      collectedCash: 0,
      collectedElectronic: 0,
      collectedExtra: 0,
      incomes: [],
      outcomes: [],
    };
    const cash = await this.getCurrent();
    if (!cash) return base;

    // CASH-20: loans made in the cash, by renewal.
    const loans = await db
      .select({
        renewal: sql<number>`coalesce(${sales.is_renewal}, 0)`,
        count: sql<number>`count(*)`,
        amount: sql<number>`coalesce(sum(${sales.amount}), 0)`,
      })
      .from(sales)
      .where(eq(sales.cash_id, cash.id))
      .groupBy(sql`coalesce(${sales.is_renewal}, 0)`);
    const loanTotals = (renewal: boolean) => {
      const row = loans.find((loan) => (loan.renewal === 1) === renewal);
      return row ? { count: row.count, amount: row.amount } : empty;
    };

    // CASH-24/25: payments whose movement is in the cash.
    const [snapshot] = await db
      .select({ ids: cashSnapshots.expected_sales_to_collect })
      .from(cashSnapshots)
      .where(eq(cashSnapshots.cash_id, cash.id))
      .limit(1);
    const scheduled = new Set(parseSaleIds(snapshot?.ids));
    const payments = await db
      .select({ saleId: salePayments.sale_id, amount: salePayments.amount, method: salePayments.payment_method })
      .from(salePayments)
      .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
      .where(eq(unitCashMovements.cash_id, cash.id));
    let collectedCash = 0;
    let collectedElectronic = 0;
    let collectedExtra = 0;
    for (const payment of payments) {
      const amount = payment.amount ?? 0;
      if (payment.method === "cash") collectedCash += amount;
      else if (payment.method === "electronic") collectedElectronic += amount;
      if (!payment.saleId || !scheduled.has(payment.saleId)) collectedExtra += amount;
    }

    // CASH-21: movements with a type (payments and disbursements have none), by type.
    const movements = await db
      .select({
        category: movementTypes.category,
        name: movementTypes.name,
        count: sql<number>`count(*)`,
        amount: sql<number>`coalesce(sum(${unitCashMovements.amount}), 0)`,
      })
      .from(unitCashMovements)
      .innerJoin(movementTypes, eq(movementTypes.id, unitCashMovements.movement_type_id))
      .where(and(eq(unitCashMovements.cash_id, cash.id), isNotNull(unitCashMovements.movement_type_id)))
      .groupBy(movementTypes.id);

    return {
      ...base,
      newLoans: loanTotals(false),
      renewedLoans: loanTotals(true),
      collectedCash,
      collectedElectronic,
      collectedExtra,
      ...summarizeMovementTypes(movements),
    };
  },
};
