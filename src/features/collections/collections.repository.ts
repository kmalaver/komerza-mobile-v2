import { and, asc, eq, exists, gt, inArray, isNull, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import { uuidv7 } from "uuidv7";

import { cashRepository } from "@/features/cash/cash.repository";
import { geoCoordinates, insertGeoEvent } from "@/features/geolocation/geo-events";
import { dateInZone } from "@/features/sales/installments";
import { installmentValue, pendingInstallments, toFrequency } from "@/features/sales/sales.logic";
import { activityOf, customerIdsMatching, salesRepository, toListItem } from "@/features/sales/sales.repository";
import { PAYMENT_FREQUENCIES } from "@/features/sales/sales.types";
import { LocalWriteError } from "@/shared/data/local-write-error";
import { db, type Tx } from "@/shared/db/database";
import {
  cashSnapshots,
  customers,
  paymentApprovals,
  presales,
  salePayments,
  sales,
  saleUnpayments,
  unitCashMovementFiles,
  unitCashMovements,
  unpaymentReasons,
} from "@/shared/db/schema";
import { getT } from "@/shared/i18n";
import { cancelPhotoUploads, discardOnFailure, fileRow, insertPhotoFiles, preparePhotos } from "@/shared/uploads/photo-files";
import { kickUploads } from "@/shared/uploads/upload-queue";

import { allowedPayment, APPROVAL_LOOKUP_TOLERANCE, APPROVAL_USE_TOLERANCE, installmentsSpanned, needsApproval } from "./collections.logic";
import {
  COLLECTION_STATUSES,
  type ApprovalRequest,
  type CollectionCounts,
  type CollectionItem,
  type CollectionQuery,
  type CollectionsPage,
  type CollectionStatus,
  type PaymentInput,
  type PaymentLock,
  type PaymentSale,
  type UnpaymentInput,
  type UnpaymentReason,
} from "./collections.types";

/**
 * The route of the open cash (COLL-01..20), read from the synced local DB.
 * Search and chips are SQL conditions, so only a page's rows are loaded.
 * Read-only: payments and missed payments are written elsewhere.
 */
export interface CollectionsRepository {
  /** COLL-01..18: a page of the route (or of the loans outside it), in route order. */
  listCollections(query: CollectionQuery, offset: number): Promise<CollectionsPage>;
  /** COLL-18/19: the chips' counts over the searched set. */
  countCollections(search: string, unscheduled: boolean): Promise<CollectionCounts>;
  /** A loan for its pay screen, or null if it doesn't exist. */
  getPaymentSale(saleId: string): Promise<PaymentSale | null>;
  /**
   * COLL-44..48: records a payment, replacing the loan's payment and missed
   * payment of this cash (COLL-45), and updates the loan. One transaction.
   */
  registerPayment(input: PaymentInput): Promise<{ id: string }>;
  /** COLL-40: asks the office for an approval code; the code comes back by sync. */
  requestApproval(request: ApprovalRequest): Promise<void>;
  /** COLL-53: active reasons, by name. */
  listUnpaymentReasons(): Promise<UnpaymentReason[]>;
  /** COLL-54..56: records a missed payment, replacing the loan's payment and missed payment of this cash. */
  registerUnpayment(input: UnpaymentInput): Promise<{ id: string }>;
}

const COLLECTIONS_PAGE_SIZE = 30;

/** The cash's snapshot of loans to visit; null when it has none (COLL-02). */
async function scheduledIds(cashId: string): Promise<string[] | null> {
  const [row] = await db.select({ ids: cashSnapshots.expected_sales_to_collect }).from(cashSnapshots).where(eq(cashSnapshots.cash_id, cashId)).limit(1);
  if (!row) return null;
  try {
    const ids: unknown = JSON.parse(row.ids ?? "[]");
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Loans with a payment whose movement is in the cash (COLL-03/06). */
function paidInCashIds(cashId: string) {
  return db
    .select({ id: salePayments.sale_id })
    .from(salePayments)
    .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
    .where(eq(unitCashMovements.cash_id, cashId));
}

/** COLL-05, in SQL so chips can filter on it. A missed payment counts by cash (the legacy compared dates). */
function statusSql(cashId: string) {
  const missed = exists(
    db
      .select({ one: sql`1` })
      .from(saleUnpayments)
      .where(and(eq(saleUnpayments.sale_id, sales.id), eq(saleUnpayments.cash_id, cashId))),
  );
  return sql<CollectionStatus>`case
    when ${sales.total_amount} > 0 and coalesce(${sales.paid_amount}, 0) >= ${sales.total_amount} then 'cancelled'
    when ${inArray(sales.id, paidInCashIds(cashId))} then 'paid'
    when ${missed} then 'unpaid'
    else 'pending' end`;
}

/** COLL-03 / COLL-16 / COLL-17: the route, or the loans outside it. */
function scopeCondition(cashId: string, ids: string[], unscheduled: boolean): SQL | undefined {
  const paid = inArray(sales.id, paidInCashIds(cashId));
  if (!unscheduled) return ids.length > 0 ? or(inArray(sales.id, ids), paid) : paid;
  // Active loans (or ones paid in this cash) that the cash didn't plan.
  const outside = or(eq(sales.is_active, 1), paid);
  return ids.length > 0 ? and(notInArray(sales.id, ids), outside) : outside;
}

/** COLL-09: `route_order` ascending, those without it last by creation. */
const ROUTE_ORDER = [sql`${sales.route_order} is null`, asc(sales.route_order), asc(sales.created_at), asc(sales.id)];

export const collectionsRepository: CollectionsRepository = {
  async listCollections({ search, filters }, offset) {
    const [cash, unit] = await Promise.all([cashRepository.getCurrent(), salesRepository.getUnit()]);
    if (!cash || !unit) return { items: [], nextOffset: null };
    const ids = await scheduledIds(cash.id);
    const customerIds = await customerIdsMatching(search);
    if (ids === null || customerIds?.length === 0) return { items: [], nextOffset: null };

    const status = statusSql(cash.id);
    const rows = await db
      .select({ sale: sales, customer: customers, status })
      .from(sales)
      // COLL-04: loans without a customer are skipped.
      .innerJoin(customers, eq(customers.id, sales.customer_id))
      .where(
        and(
          scopeCondition(cash.id, ids, filters.unscheduled),
          customerIds ? inArray(sales.customer_id, customerIds) : undefined,
          filters.statuses.length > 0 ? inArray(status, filters.statuses) : undefined,
          // COLL-14: with a frequency picked, loans without one drop out.
          filters.frequencies.length > 0 ? inArray(sales.payment_frequency, filters.frequencies) : undefined,
        ),
      )
      .orderBy(...ROUTE_ORDER)
      .limit(COLLECTIONS_PAGE_SIZE + 1)
      .offset(offset);

    const page = rows.slice(0, COLLECTIONS_PAGE_SIZE);
    const pageIds = page.map((row) => row.sale.id);
    const [activity, paidToday] = await Promise.all([activityOf(pageIds), paidInCashByLoan(cash.id, pageIds)]);
    const today = dateInZone(new Date(), unit.timeZone);
    const scheduled = new Set(ids);
    return {
      items: page.map(({ sale, customer, status: collectionStatus }): CollectionItem => {
        const item = toListItem(sale, customer, unit, today, activity.get(sale.id));
        return {
          ...item,
          collectionStatus,
          paidInCash: paidToday.get(sale.id) ?? 0,
          pendingInstallments: pendingInstallments(item.total, item.paid, item.installments),
          scheduled: scheduled.has(sale.id),
        };
      }),
      nextOffset: rows.length > COLLECTIONS_PAGE_SIZE ? offset + COLLECTIONS_PAGE_SIZE : null,
    };
  },

  async countCollections(search, unscheduled) {
    const none: CollectionCounts = {
      statuses: { pending: 0, paid: 0, unpaid: 0, cancelled: 0 },
      frequencies: { daily: 0, weekly: 0, biweekly: 0, monthly: 0 },
      unscheduled: 0,
    };
    const cash = await cashRepository.getCurrent();
    if (!cash) return none;
    const ids = await scheduledIds(cash.id);
    const customerIds = await customerIdsMatching(search);
    if (ids === null || customerIds?.length === 0) return none;

    const status = statusSql(cash.id);
    const count = (condition: SQL | undefined) => sql<number>`coalesce(sum(case when ${condition ?? sql`1`} then 1 else 0 end), 0)`;
    // COLL-18: chips count the searched set; with "No programados" on, only those loans.
    const searched = customerIds ? inArray(sales.customer_id, customerIds) : undefined;
    const outside = scopeCondition(cash.id, ids, true);
    // Status and frequency count what the list can show; "No programados" always counts the loans outside the route.
    const visible = unscheduled ? outside : scopeCondition(cash.id, ids, false);
    const [row] = await db
      .select({
        ...Object.fromEntries(COLLECTION_STATUSES.map((s) => [s, count(and(sql`${status} = ${s}`, visible))])),
        ...Object.fromEntries(PAYMENT_FREQUENCIES.map((f) => [f, count(and(eq(sales.payment_frequency, f), visible))])),
        // The rows planned by the cash don't count as outside it.
        outside: count(ids.length > 0 ? notInArray(sales.id, ids) : undefined),
      })
      .from(sales)
      .innerJoin(customers, eq(customers.id, sales.customer_id))
      .where(and(or(scopeCondition(cash.id, ids, false), outside), searched));
    if (!row) return none;
    const total = row as Record<string, number>;
    return {
      statuses: Object.fromEntries(COLLECTION_STATUSES.map((s) => [s, Number(total[s])])) as CollectionCounts["statuses"],
      frequencies: Object.fromEntries(PAYMENT_FREQUENCIES.map((f) => [f, Number(total[f])])) as CollectionCounts["frequencies"],
      unscheduled: Number(total.outside),
    };
  },

  async getPaymentSale(saleId) {
    const [cash, unit] = await Promise.all([cashRepository.getCurrent(), salesRepository.getUnit()]);
    const [row] = await db
      .select({ sale: sales, customer: customers })
      .from(sales)
      .leftJoin(customers, eq(customers.id, sales.customer_id))
      .where(eq(sales.id, saleId))
      .limit(1);
    if (!row || !unit) return null;

    const [activity, paidToday, lock, approvals] = await Promise.all([
      activityOf([saleId]),
      cash ? paidInCashByLoan(cash.id, [saleId]) : new Map<string, number>(),
      lockOf(db, row.sale),
      cash
        ? db
            .select()
            .from(paymentApprovals)
            .where(and(eq(paymentApprovals.sale_id, saleId), eq(paymentApprovals.cash_id, cash.id), or(isNull(paymentApprovals.is_used), ne(paymentApprovals.is_used, 1))))
        : [],
    ]);
    const item = toListItem(row.sale, row.customer, unit, dateInZone(new Date(), unit.timeZone), activity.get(saleId));
    return {
      sale: item,
      paidInCash: paidToday.get(saleId) ?? 0,
      maxPaymentLimit: unit.frequencies[item.frequency]?.maxPaymentLimit ?? 0,
      lock,
      approvals: approvals.flatMap((approval) =>
        approval.status === "pending" || approval.status === "approved"
          ? [{ id: approval.id, status: approval.status, code: approval.code, amount: approval.amount ?? 0, count: approval.count ?? 0 }]
          : [],
      ),
    };
  },

  async registerPayment(input) {
    const { cashId, unit } = await requireOpenCash();
    const errors = getT().collections.errors;
    const uploads = await preparePhotos(input.newPhotos, "sale_payments");
    const id = uuidv7();
    const movementId = uuidv7();
    const now = new Date().toISOString();
    await discardOnFailure(uploads, () =>
      db.transaction(async (tx) => {
        const [sale] = await tx.select().from(sales).where(eq(sales.id, input.saleId)).limit(1);
        if (!sale) throw new LocalWriteError("sale.not_found", getT().sales.errors.notFound);
        const lock = await lockOf(tx, sale);
        if (lock) throw new LocalWriteError(`payment.${lock}`, lockMessage(lock));

        const total = sale.total_amount ?? sale.amount ?? 0;
        const installmentAmount = installmentValue(total, sale.installments_count ?? 0);
        const [{ taken }] = await tx
          .select({ taken: sql<number>`coalesce(sum(${salePayments.amount}), 0)` })
          .from(salePayments)
          .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
          .where(and(eq(salePayments.sale_id, sale.id), eq(unitCashMovements.cash_id, cashId)));
        const paid = sale.paid_amount ?? 0;
        const allowed = allowedPayment({ total, paid, paidInCash: Number(taken) });
        // COLL-44, in order.
        if (input.amount <= 0) throw new LocalWriteError("payment.amount_min", errors.amountMin);
        if (input.amount > allowed) throw new LocalWriteError("payment.amount_max", errors.amountMax);

        // COLL-38/43: past the unit's limit the payment needs an approved, unused code of this loan.
        const limit = unit.frequencies[toFrequency(sale.payment_frequency)]?.maxPaymentLimit ?? 0;
        const count = installmentsSpanned(input.amount, installmentAmount);
        let approvalId: string | null = null;
        if (needsApproval(count, limit)) {
          const candidates = await tx
            .select()
            .from(paymentApprovals)
            .where(and(eq(paymentApprovals.sale_id, sale.id), eq(paymentApprovals.status, "approved"), or(isNull(paymentApprovals.is_used), ne(paymentApprovals.is_used, 1))));
          const match = candidates.find(
            (approval) =>
              input.approvalKey !== null && approval.code === input.approvalKey && Math.abs((approval.amount ?? 0) - input.amount) <= APPROVAL_USE_TOLERANCE,
          );
          if (!match) throw new LocalWriteError("payment.invalid_key", errors.invalidKey);
          approvalId = match.id;
        }

        // COLL-45: the new payment replaces this cash's payment and missed payment.
        await removeCashActivityIn(tx, sale.id, cashId, now);
        const [current] = await tx.select({ paid: sales.paid_amount }).from(sales).where(eq(sales.id, sale.id)).limit(1);
        const newPaid = (current?.paid ?? paid) + input.amount;
        const paidOff = newPaid >= total;

        // COLL-46: the money comes into the cash.
        await tx.insert(unitCashMovements).values({
          id: movementId,
          cash_id: cashId,
          type: "income",
          category: "payment",
          // Stored data the server and web expect, not UI text: don't translate.
          description: "Pago de venta",
          amount: input.amount,
          ...geoCoordinates(input.geo),
          created_at: now,
        });
        await tx.insert(salePayments).values({
          id,
          sale_id: sale.id,
          movement_id: movementId,
          cash_id: cashId,
          amount: input.amount,
          payment_date: now,
          payment_method: input.method,
        });
        // COLL-48
        await tx
          .update(sales)
          .set({
            paid_amount: newPaid,
            status: paidOff ? "completed" : "in_progress",
            is_active: paidOff ? 0 : 1,
            finished_at: paidOff ? now : null,
            updated_at: now,
          })
          .where(eq(sales.id, sale.id));
        if (approvalId) await tx.update(paymentApprovals).set({ is_used: 1, updated_at: now }).where(eq(paymentApprovals.id, approvalId));
        await insertPhotoFiles(tx, uploads, (upload) =>
          tx.insert(unitCashMovementFiles).values({ ...fileRow(upload, now), movement_id: movementId }),
        );
        if (input.geo) {
          await insertGeoEvent(tx, { geo: input.geo, operation: "payment", refId: id, saleId: sale.id, customerId: sale.customer_id, occurredAt: now });
        }
      }),
    );
    kickUploads();
    return { id };
  },

  async requestApproval({ saleId, count, amount }) {
    const { cashId } = await requireOpenCash();
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      const pending = await tx
        .select({ amount: paymentApprovals.amount })
        .from(paymentApprovals)
        .where(and(eq(paymentApprovals.sale_id, saleId), eq(paymentApprovals.cash_id, cashId), eq(paymentApprovals.status, "pending")));
      // COLL-40: one request per amount; asking again waits for the office.
      if (pending.some((request) => Math.abs((request.amount ?? 0) - amount) <= APPROVAL_LOOKUP_TOLERANCE)) return;
      await tx
        .insert(paymentApprovals)
        // `code` is NOT NULL on the server, which makes it the same way at its own request endpoint: 4 digits. What
        // guards the payment is the office's approval (the server forces `pending` and only the web approves), not the code.
        .values({ id: uuidv7(), cash_id: cashId, sale_id: saleId, status: "pending", code: newApprovalCode(), count, amount, created_at: now, updated_at: now });
    });
  },

  async listUnpaymentReasons() {
    const rows = await db
      .select({ id: unpaymentReasons.id, name: unpaymentReasons.name })
      .from(unpaymentReasons)
      .where(eq(unpaymentReasons.is_active, 1))
      .orderBy(asc(unpaymentReasons.name));
    return rows.map((row) => ({ id: row.id, name: row.name ?? "" }));
  },

  async registerUnpayment(input) {
    const { cashId } = await requireOpenCash();
    const id = uuidv7();
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      const [sale] = await tx.select().from(sales).where(eq(sales.id, input.saleId)).limit(1);
      if (!sale) throw new LocalWriteError("sale.not_found", getT().sales.errors.notFound);
      const lock = await lockOf(tx, sale);
      if (lock) throw new LocalWriteError(`payment.${lock}`, lockMessage(lock));

      // COLL-55: the missed payment replaces this cash's payment and missed payment.
      await removeCashActivityIn(tx, sale.id, cashId, now);
      await tx.insert(saleUnpayments).values({
        id,
        sale_id: sale.id,
        reason_id: input.reasonId,
        cash_id: cashId,
        comments: input.comments,
        ...geoCoordinates(input.geo),
        created_at: now,
      });
      if (input.geo) {
        await insertGeoEvent(tx, { geo: input.geo, operation: "unpayment", refId: id, saleId: sale.id, customerId: sale.customer_id, occurredAt: now });
      }
    });
    return { id };
  },
};

async function requireOpenCash() {
  const [cash, unit] = await Promise.all([cashRepository.getCurrent(), salesRepository.getUnit()]);
  if (!cash) throw new LocalWriteError("cash.not_open", getT().sales.errors.noOpenCash);
  if (!unit) throw new LocalWriteError("unit.missing", getT().common.errors.generic);
  return { cashId: cash.id, unit };
}

/** COLL-36: a finished loan is locked once the customer has a newer loan or a pending application. */
async function lockOf(tx: Pick<Tx, "select">, sale: typeof sales.$inferSelect): Promise<PaymentLock | null> {
  if (!sale.finished_at || !sale.customer_id || !sale.created_at) return null;
  const [newer] = await tx
    .select({ id: sales.id })
    .from(sales)
    .where(and(eq(sales.customer_id, sale.customer_id), ne(sales.id, sale.id), gt(sales.created_at, sale.created_at)))
    .limit(1);
  if (newer) return "renewed";
  const [pending] = await tx
    .select({ id: presales.id })
    .from(presales)
    .where(and(eq(presales.customer_id, sale.customer_id), eq(presales.status, "pending")))
    .limit(1);
  return pending ? "pendingApplication" : null;
}

function lockMessage(lock: PaymentLock) {
  const errors = getT().collections.errors;
  return lock === "renewed" ? errors.renewed : errors.pendingApplication;
}

/**
 * SALE-98 / COLL-45: undoes the loan's payments of the cash: gives back what
 * they paid, reopens the loan, and removes each payment with its movement and
 * the movement's photos. Also drops the loan's missed payment of the cash.
 */
export async function removeCashActivityIn(tx: Tx, saleId: string, cashId: string, now: string) {
  const payments = await tx
    .select({ id: salePayments.id, amount: salePayments.amount, movementId: salePayments.movement_id })
    .from(salePayments)
    .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
    .where(and(eq(salePayments.sale_id, saleId), eq(unitCashMovements.cash_id, cashId)));
  if (payments.length > 0) {
    const [sale] = await tx.select({ paid: sales.paid_amount }).from(sales).where(eq(sales.id, saleId)).limit(1);
    const returned = payments.reduce((sum, payment) => sum + (payment.amount ?? 0), 0);
    await tx
      .update(sales)
      .set({ paid_amount: Math.max(0, (sale?.paid ?? 0) - returned), finished_at: null, is_active: 1, status: "in_progress", updated_at: now })
      .where(eq(sales.id, saleId));
    for (const payment of payments) {
      await tx.delete(salePayments).where(eq(salePayments.id, payment.id));
      if (payment.movementId) {
        const files = eq(unitCashMovementFiles.movement_id, payment.movementId);
        await cancelPhotoUploads(tx, await tx.select({ path: unitCashMovementFiles.file_path }).from(unitCashMovementFiles).where(files));
        await tx.delete(unitCashMovementFiles).where(files);
        await tx.delete(unitCashMovements).where(eq(unitCashMovements.id, payment.movementId));
      }
    }
  }
  await tx.delete(saleUnpayments).where(and(eq(saleUnpayments.sale_id, saleId), eq(saleUnpayments.cash_id, cashId)));
}

/** COLL-06: what each loan was paid in the cash. */
async function paidInCashByLoan(cashId: string, saleIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (saleIds.length === 0) return out;
  const rows = await db
    .select({ saleId: salePayments.sale_id, amount: sql<number>`sum(${salePayments.amount})` })
    .from(salePayments)
    .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
    .where(and(eq(unitCashMovements.cash_id, cashId), inArray(salePayments.sale_id, saleIds)))
    .groupBy(salePayments.sale_id);
  for (const row of rows) if (row.saleId) out.set(row.saleId, Number(row.amount));
  return out;
}

/** 4 digits, leading zeros allowed, like the server's `FastRandString(CharsetNum, 4)`. */
function newApprovalCode() {
  return String(Math.floor(Math.random() * 10_000)).padStart(4, "0");
}
