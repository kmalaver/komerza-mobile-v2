import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lte, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import { uuidv7 } from "uuidv7";

import { cashRepository } from "@/features/cash/cash.repository";
import { geoCoordinates, insertGeoEvent } from "@/features/geolocation/geo-events";
import { LocalWriteError } from "@/shared/data/local-write-error";
import { db } from "@/shared/db/database";
import {
  customers,
  presaleFiles,
  presales,
  saleFiles,
  salePayments,
  sales,
  salesAdvisors,
  saleUnpayments,
  unitCashMovements,
  units,
  unpaymentReasons,
} from "@/shared/db/schema";
import { getT } from "@/shared/i18n";
import { normalizeSearch } from "@/shared/normalize-search";
import { cancelPhotoUploads, discardOnFailure, fileRow, insertPhotoFiles, preparePhotos, resolveFiles } from "@/shared/uploads/photo-files";
import { kickUploads } from "@/shared/uploads/upload-queue";

import { addDays, dateInZone, installmentDates, scheduleStart } from "./installments";
import { reasonText } from "./sale-reasons";
import { buildHistory, computeSemaphore, directSaleReasons, matchesCustomer, parseFrequencies, saleStatus, toFrequency, totalWithInterest } from "./sales.logic";
import type {
  CustomerLoanState,
  Presale,
  PresaleDetail,
  ReviewStatus,
  Sale,
  SaleCounts,
  SaleCustomer,
  SaleFilters,
  SaleInput,
  SaleListItem,
  SaleQuery,
  SalesPage,
  SalesUnit,
} from "./sales.types";

/**
 * Loans and loan applications in the synced local DB. Writes upload through
 * PowerSync (komerza-api `upload_v2_tables.go`): the server makes the
 * installments, assigns consecutives and, for applications, sends the
 * office's verdict back by sync.
 *
 * - Speaks app types; rows are mapped here.
 * - New ids are UUIDv7; a loan, its cash movement, files, uploads and
 *   location go in one transaction.
 * - No invalidation: the DB change listener does it.
 */
export interface SalesRepository {
  /** The unit's loan settings, or null before the first sync. */
  getUnit(): Promise<SalesUnit | null>;
  /**
   * SALE-01..12: a page of loans, newest activity first. Search and chips are
   * SQL conditions, so only the page's rows are loaded and computed.
   */
  listSales(query: SaleQuery, offset: number): Promise<SalesPage>;
  /** SALE-10: the chips' counts, whatever the search or chips. */
  countSales(): Promise<SaleCounts>;
  getSale(id: string): Promise<Sale | null>;
  /** CUST-64: every loan of the customer on this device, newest first. */
  listCustomerSales(customerId: string): Promise<SaleListItem[]>;
  /** CUST-40: active customers with no unfinished loan, by name. */
  listCustomers(): Promise<SaleCustomer[]>;
  getCustomer(id: string): Promise<SaleCustomer | null>;
  getCustomerLoanState(customerId: string): Promise<CustomerLoanState>;
  createSale(input: SaleInput): Promise<{ id: string }>;
  /** Terms, comments and new photos; refused once it has payments (SALE-85..93). */
  updateSale(id: string, input: SaleInput): Promise<void>;
  createPresale(input: SaleInput): Promise<{ id: string }>;
  /** Applications on the device (the last cash's), newest first. */
  listPresales(): Promise<Presale[]>;
  getPresale(id: string): Promise<PresaleDetail | null>;
}

const SALES_PAGE_SIZE = 30;

const WITH_PAYMENT = gt(sales.paid_amount, 0);
const WITHOUT_PAYMENT = or(isNull(sales.paid_amount), lte(sales.paid_amount, 0));

/** SALE-01/02: made in the cash, or paid off with a payment whose movement is in it. */
function cashPredicates(cashId: string) {
  const paidInCash = db
    .select({ id: salePayments.sale_id })
    .from(salePayments)
    .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
    .where(eq(unitCashMovements.cash_id, cashId));
  return {
    created: eq(sales.cash_id, cashId),
    finished: and(isNotNull(sales.finished_at), inArray(sales.id, paidInCash)),
  };
}

/** SALE-12: the matching customers are found in JS (accents, aliases), then the loans by id. Null: no search. */
export async function customerIdsMatching(search: string): Promise<string[] | null> {
  if (normalizeSearch(search.trim()) === "") return null;
  const rows = await db
    .select({
      id: customers.id,
      first_name: customers.first_name,
      last_name: customers.last_name,
      alias: customers.alias,
      document_number: customers.document_number,
      consecutive: customers.consecutive,
    })
    .from(customers);
  return rows.map(toCustomer).filter((customer) => matchesCustomer(customer, search)).map((customer) => customer.id);
}

/** SALE-07..09: AND between groups. A payment chip only keeps this cash's loans (SALE-08). */
function listCondition(cashId: string, customerIds: string[] | null, { scope, payment }: SaleFilters): SQL | undefined {
  const { created, finished } = cashPredicates(cashId);
  const parts: (SQL | undefined)[] = [];
  parts.push(scope === "today" ? created : scope === "finished" ? finished : or(created, finished));
  if (payment) parts.push(created, payment === "withPayment" ? WITH_PAYMENT : WITHOUT_PAYMENT);
  if (customerIds) parts.push(inArray(sales.customer_id, customerIds));
  return and(...parts);
}

type SaleRow = typeof sales.$inferSelect;
type CustomerRow = typeof customers.$inferSelect;

export const salesRepository: SalesRepository = {
  async getUnit() {
    const [row] = await db.select().from(units).limit(1);
    return row ? toSalesUnit(row) : null;
  },

  async listSales({ search, filters }, offset) {
    const [cash, unit] = await Promise.all([cashRepository.getCurrent(), salesRepository.getUnit()]);
    const customerIds = await customerIdsMatching(search);
    if (!cash || !unit || customerIds?.length === 0) return { items: [], nextOffset: null };

    const { finished } = cashPredicates(cash.id);
    // One extra row tells whether there is a next page.
    const rows = await db
      .select({ sale: sales, customer: customers, finishedInCash: sql<number>`(${finished})` })
      .from(sales)
      .leftJoin(customers, eq(customers.id, sales.customer_id))
      .where(listCondition(cash.id, customerIds, filters))
      // SALE-05: activity = when it was paid off here, else when it was made.
      .orderBy(desc(sql`case when ${finished} then ${sales.finished_at} else ${sales.created_at} end`), desc(sales.id))
      .limit(SALES_PAGE_SIZE + 1)
      .offset(offset);
    const page = rows.slice(0, SALES_PAGE_SIZE);
    const activity = await activityOf(page.map((row) => row.sale.id));
    const today = dateInZone(new Date(), unit.timeZone);
    return {
      items: page.map(({ sale, customer, finishedInCash }) => ({
        ...toListItem(sale, customer, unit, today, activity.get(sale.id)),
        createdInCash: sale.cash_id === cash.id,
        finishedInCash: Number(finishedInCash) === 1,
      })),
      nextOffset: rows.length > SALES_PAGE_SIZE ? offset + SALES_PAGE_SIZE : null,
    };
  },

  async countSales() {
    const none = { today: 0, finished: 0, withPayment: 0, withoutPayment: 0 };
    const cash = await cashRepository.getCurrent();
    if (!cash) return none;

    const { created, finished } = cashPredicates(cash.id);
    const count = (condition: SQL | undefined) => sql<number>`coalesce(sum(case when ${condition ?? sql`1`} then 1 else 0 end), 0)`;
    const [row] = await db
      .select({
        today: count(created),
        finished: count(finished),
        withPayment: count(sql`${created} and ${WITH_PAYMENT}`),
        withoutPayment: count(sql`${created} and ${WITHOUT_PAYMENT}`),
      })
      .from(sales);
    if (!row) return none;
    return {
      today: Number(row.today),
      finished: Number(row.finished),
      withPayment: Number(row.withPayment),
      withoutPayment: Number(row.withoutPayment),
    };
  },

  async listCustomerSales(customerId) {
    const unit = await salesRepository.getUnit();
    if (!unit) return [];
    const rows = await db
      .select({ sale: sales, customer: customers })
      .from(sales)
      .leftJoin(customers, eq(customers.id, sales.customer_id))
      .where(eq(sales.customer_id, customerId))
      .orderBy(desc(sales.created_at));
    const activity = await activityOf(rows.map((row) => row.sale.id));
    const today = dateInZone(new Date(), unit.timeZone);
    return rows.map(({ sale, customer }) => toListItem(sale, customer, unit, today, activity.get(sale.id)));
  },

  async getSale(id) {
    const [[row], unit, cash] = await Promise.all([
      db.select({ sale: sales, customer: customers }).from(sales).leftJoin(customers, eq(customers.id, sales.customer_id)).where(eq(sales.id, id)).limit(1),
      salesRepository.getUnit(),
      cashRepository.getCurrent(),
    ]);
    if (!row || !unit) return null;
    const { sale, customer } = row;
    const openedAt = cash?.openedAt ?? null;

    const [payments, missed, files, activity] = await Promise.all([
      db
        .select({ id: salePayments.id, amount: salePayments.amount, date: salePayments.payment_date })
        .from(salePayments)
        .where(eq(salePayments.sale_id, id)),
      db
        .select({ id: saleUnpayments.id, date: saleUnpayments.created_at, comments: saleUnpayments.comments, reason: unpaymentReasons.name })
        .from(saleUnpayments)
        .leftJoin(unpaymentReasons, eq(unpaymentReasons.id, saleUnpayments.reason_id))
        .where(eq(saleUnpayments.sale_id, id)),
      db
        .select({ id: saleFiles.id, path: saleFiles.file_path, createdAt: saleFiles.created_at })
        .from(saleFiles)
        .where(eq(saleFiles.sale_id, id))
        .orderBy(asc(saleFiles.created_at)),
      activityOf([id]),
    ]);

    const today = dateInZone(new Date(), unit.timeZone);
    const item = toListItem(sale, customer, unit, today, activity.get(id));
    const createdAtOf = new Map(files.map((file) => [file.id, file.createdAt ?? ""]));
    const paymentDates = payments.flatMap((payment) => (payment.date ? [payment.date] : [])).sort();
    return {
      ...item,
      createdInCash: cash !== null && sale.cash_id === cash.id,
      finishedInCash: false,
      customerId: sale.customer_id,
      presaleId: sale.presale_id,
      cashId: sale.cash_id,
      inOpenCash: cash !== null && sale.cash_id === cash.id,
      paymentDay: sale.payment_day,
      paymentStartDate: sale.payment_start_date,
      comments: sale.comments ?? "",
      lastPaymentDate: paymentDates.at(-1) ?? null,
      schedule: scheduleOf(sale, unit),
      history: buildHistory({
        total: item.total,
        installments: item.installments,
        createdAt: sale.created_at ?? "",
        initialPaid: sale.initial_paid_amount ?? 0,
        payments: payments.map((payment) => ({ id: payment.id, amount: payment.amount ?? 0, date: payment.date ?? "" })),
        missed: missed.map((entry) => ({ id: entry.id, date: entry.date ?? "", reason: entry.reason, comments: entry.comments })),
      }),
      files: (await resolveFiles(files)).map((file) => ({
        ...file,
        removable: openedAt !== null && (createdAtOf.get(file.id) ?? "") >= openedAt,
      })),
    };
  },

  async listCustomers() {
    // CUST-40: not those with an unfinished loan (any cash). One with a loan made in this cash
    // still shows; choosing them is refused on the form (CUST-45), as in legacy.
    const unfinished = db
      .select({ id: sales.customer_id })
      .from(sales)
      .where(and(isNotNull(sales.customer_id), isNull(sales.finished_at)));
    const rows = await db
      .select()
      .from(customers)
      .where(and(or(isNull(customers.is_active), ne(customers.is_active, 0)), notInArray(customers.id, unfinished)))
      .orderBy(asc(customers.first_name), asc(customers.last_name));
    return rows.map(toCustomer);
  },

  async getCustomer(id) {
    const [row] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    return row ? toCustomer(row) : null;
  },

  async getCustomerLoanState(customerId) {
    const cash = await cashRepository.getCurrent();
    return loanStateIn(db, customerId, cash?.id ?? null);
  },

  async createSale(input) {
    const { cashId, unit } = await requireOpenCash();
    assertDirectSale(input, unit);
    const uploads = await preparePhotos(input.newPhotos, "sales");
    const sellerId = await advisorId();
    const id = uuidv7();
    const movementId = uuidv7();
    const now = new Date().toISOString();
    await discardOnFailure(uploads, () =>
      db.transaction(async (tx) => {
        // SALE-49, inside the transaction so nothing lands in between.
        const state = await loanStateIn(tx, input.customerId, cashId);
        if (state.hasActiveSale) throw new LocalWriteError("sale.customer_has_active", getT().sales.errors.customerHasActive);

        // SALE-50: the money leaves the cash; the balance is derived from movements.
        await tx.insert(unitCashMovements).values({
          id: movementId,
          cash_id: cashId,
          type: "outcome",
          category: "sale",
          // Stored data the server and web expect, not UI text: don't translate.
          description: "Venta",
          amount: input.amount,
          ...geoCoordinates(input.geo),
          created_at: now,
        });
        await tx.insert(sales).values({
          id,
          customer_id: input.customerId,
          is_renewal: state.isRenewal ? 1 : 0,
          ...terms(input),
          seller_id: sellerId,
          comments: input.comments,
          is_active: 1,
          paid_amount: 0,
          // The API asks v2 to always send it: tomorrow in the unit's time zone.
          payment_start_date: addDays(dateInZone(new Date(), unit.timeZone), 1),
          status: "in_progress",
          cash_id: cashId,
          movement_id: movementId,
          created_at: now,
          updated_at: now,
        });
        await insertPhotoFiles(tx, uploads, (upload) =>
          tx.insert(saleFiles).values({ ...fileRow(upload, now, sellerId), sale_id: id }),
        );
        if (input.geo) {
          await insertGeoEvent(tx, { geo: input.geo, operation: "sale", refId: id, saleId: id, customerId: input.customerId, occurredAt: now });
        }
      }),
    );
    kickUploads();
    return { id };
  },

  async updateSale(id, input) {
    const { cashId, unit } = await requireOpenCash();
    assertDirectSale(input, unit);
    const uploads = await preparePhotos(input.newPhotos, "sales");
    const sellerId = await advisorId();
    const now = new Date().toISOString();
    await discardOnFailure(uploads, () =>
      db.transaction(async (tx) => {
        const [sale] = await tx.select().from(sales).where(eq(sales.id, id)).limit(1);
        if (!sale) throw new LocalWriteError("sale.not_found", getT().sales.errors.notFound);
        // SALE-88, checked again here in case a payment landed while editing.
        const [payment] = await tx.select({ id: salePayments.id }).from(salePayments).where(eq(salePayments.sale_id, id)).limit(1);
        if ((sale.paid_amount ?? 0) > 0 || payment) {
          throw new LocalWriteError("sale.has_payments", getT().sales.errors.hasPayments);
        }
        const amountChanged = input.amount !== sale.amount;
        // SALE-89
        if (amountChanged && sale.cash_id !== cashId) {
          throw new LocalWriteError("sale.other_cash", getT().sales.errors.otherCash);
        }

        await tx
          .update(sales)
          .set({ ...terms(input), comments: input.comments, updated_at: now })
          .where(eq(sales.id, id));
        // SALE-92: the cash movement follows the amount.
        if (amountChanged && sale.movement_id) {
          await tx.update(unitCashMovements).set({ amount: input.amount }).where(eq(unitCashMovements.id, sale.movement_id));
        }
        if (input.removedFileIds.length > 0) {
          const removed = and(eq(saleFiles.sale_id, id), inArray(saleFiles.id, input.removedFileIds));
          await cancelPhotoUploads(tx, await tx.select({ path: saleFiles.file_path }).from(saleFiles).where(removed));
          await tx.delete(saleFiles).where(removed);
        }
        await insertPhotoFiles(tx, uploads, (upload) =>
          tx.insert(saleFiles).values({ ...fileRow(upload, now, sellerId), sale_id: id }),
        );
      }),
    );
    kickUploads();
  },

  async createPresale(input) {
    const { cashId } = await requireOpenCash();
    const uploads = await preparePhotos(input.newPhotos, "presales");
    const sellerId = await advisorId();
    const id = uuidv7();
    const now = new Date().toISOString();
    await discardOnFailure(uploads, () =>
      db.transaction(async (tx) => {
        const state = await loanStateIn(tx, input.customerId, cashId);
        if (state.hasActiveSale) throw new LocalWriteError("sale.customer_has_active", getT().sales.errors.customerHasActive);
        if (state.hasPendingApplication) {
          throw new LocalWriteError("presale.pending", getT().sales.errors.pendingApplication);
        }
        // No cash_id: the server sets the open cash itself (and rejects the column).
        await tx.insert(presales).values({
          id,
          customer_id: input.customerId,
          is_renewal: state.isRenewal ? 1 : 0,
          ...terms(input),
          seller_id: sellerId,
          comments: input.comments,
          // The server sets it again; the office's verdict comes back by sync.
          status: "pending",
          created_at: now,
          updated_at: now,
        });
        await insertPhotoFiles(tx, uploads, (upload) =>
          tx.insert(presaleFiles).values({ ...fileRow(upload, now, sellerId), presale_id: id }),
        );
        if (input.geo) {
          await insertGeoEvent(tx, { geo: input.geo, operation: "presale", refId: id, saleId: null, customerId: input.customerId, occurredAt: now });
        }
      }),
    );
    kickUploads();
    return { id };
  },

  async listPresales() {
    const rows = await db
      .select({ presale: presales, customer: customers, saleId: sales.id })
      .from(presales)
      .leftJoin(customers, eq(customers.id, presales.customer_id))
      .leftJoin(sales, eq(sales.presale_id, presales.id))
      .orderBy(desc(presales.created_at));
    return rows.map(toPresale);
  },

  async getPresale(id) {
    const [row] = await db
      .select({ presale: presales, customer: customers, saleId: sales.id })
      .from(presales)
      .leftJoin(customers, eq(customers.id, presales.customer_id))
      .leftJoin(sales, eq(sales.presale_id, presales.id))
      .where(eq(presales.id, id))
      .limit(1);
    if (!row) return null;
    const files = await db
      .select({ id: presaleFiles.id, path: presaleFiles.file_path })
      .from(presaleFiles)
      .where(eq(presaleFiles.presale_id, id))
      .orderBy(asc(presaleFiles.created_at));
    return { ...toPresale(row), files: await resolveFiles(files) };
  },
};

async function requireOpenCash() {
  const [cash, unit] = await Promise.all([cashRepository.getCurrent(), salesRepository.getUnit()]);
  if (!cash) throw new LocalWriteError("cash.not_open", getT().sales.errors.noOpenCash);
  if (!unit) throw new LocalWriteError("unit.missing", getT().common.errors.generic);
  return { cashId: cash.id, unit };
}

/** SALE-46/90: the form already holds back out-of-policy terms; this is the same check at the write, in case the unit changed meanwhile. */
function assertDirectSale(input: SaleInput, unit: SalesUnit) {
  const [reason] = directSaleReasons(input, unit);
  if (reason) throw new LocalWriteError("sale.out_of_policy", reasonText(reason, getT()));
}

/** The unit's advisor (seller of its loans, uploader of their files). */
async function advisorId(): Promise<string | null> {
  const [row] = await db.select({ id: salesAdvisors.id }).from(salesAdvisors).limit(1);
  return row?.id ?? null;
}

/** SALE-34 and the application checks; `tx` so writes can check inside their transaction. */
async function loanStateIn(tx: Pick<typeof db, "select">, customerId: string, cashId: string | null): Promise<CustomerLoanState> {
  const loans = await tx
    .select({ cashId: sales.cash_id, finishedAt: sales.finished_at })
    .from(sales)
    .where(eq(sales.customer_id, customerId));
  const pending = await tx
    .select({ id: presales.id })
    .from(presales)
    .where(and(eq(presales.customer_id, customerId), eq(presales.status, "pending")))
    .limit(1);
  return {
    hasActiveSale: loans.some((loan) => loan.finishedAt === null || (cashId !== null && loan.cashId === cashId)),
    hasPendingApplication: pending.length > 0,
    // a guess until the upload: sales finished long ago aren't synced, so the
    // server works it out again and the synced row corrects it
    isRenewal: loans.length > 0,
  };
}

/** Columns the loan terms set, on loans and applications alike (SALE-44/47). */
function terms(input: SaleInput) {
  return {
    amount: input.amount,
    payment_frequency: input.frequency,
    installments_count: input.installments,
    interest_rate: input.interestRate,
    // SALE-47: the client's total is never trusted, always recomputed.
    total_amount: totalWithInterest(input.amount, input.interestRate),
    payment_day: input.paymentDay,
  };
}

export type Activity = { hasPayment: boolean; days: Set<string> };

/** Payment and missed-payment instants per loan, for the grace day and "has payments". */
export async function activityOf(saleIds: string[]): Promise<Map<string, Activity>> {
  const out = new Map<string, Activity>();
  if (saleIds.length === 0) return out;
  const [payments, missed] = await Promise.all([
    db.select({ saleId: salePayments.sale_id, at: salePayments.payment_date }).from(salePayments).where(inArray(salePayments.sale_id, saleIds)),
    db.select({ saleId: saleUnpayments.sale_id, at: saleUnpayments.created_at }).from(saleUnpayments).where(inArray(saleUnpayments.sale_id, saleIds)),
  ]);
  const entry = (saleId: string) => {
    let activity = out.get(saleId);
    if (!activity) {
      activity = { hasPayment: false, days: new Set() };
      out.set(saleId, activity);
    }
    return activity;
  };
  for (const row of payments) {
    if (!row.saleId) continue;
    entry(row.saleId).hasPayment = true;
    if (row.at) entry(row.saleId).days.add(row.at);
  }
  for (const row of missed) {
    if (row.saleId && row.at) entry(row.saleId).days.add(row.at);
  }
  return out;
}

export function toListItem(
  sale: SaleRow,
  customer: CustomerRow | null,
  unit: SalesUnit,
  today: string,
  activity: Activity | undefined,
): SaleListItem {
  const amount = sale.amount ?? 0;
  const total = sale.total_amount ?? amount;
  const paid = sale.paid_amount ?? 0;
  const installments = sale.installments_count ?? 0;
  const frequency = toFrequency(sale.payment_frequency);
  const hadActivityToday = [...(activity?.days ?? [])].some((at) => dateInZone(new Date(at), unit.timeZone) === today);
  return {
    id: sale.id,
    consecutive: sale.consecutive,
    customer: customer ? toCustomer(customer) : null,
    amount,
    total,
    paid,
    installments: installments || 1,
    interestRate: sale.interest_rate ?? 0,
    frequency,
    status: saleStatus({ finishedAt: sale.finished_at, isActive: sale.is_active !== 0, paid, total }),
    semaphore: computeSemaphore({
      frequency,
      schedule: scheduleOf(sale, unit),
      paid,
      total,
      installments,
      finishedOn: sale.finished_at ? dateInZone(new Date(sale.finished_at), unit.timeZone) : null,
      storedDiff: sale.stored_semaphore_days,
      hadActivityToday,
      today,
      unit,
    }),
    createdInCash: false,
    finishedInCash: false,
    editable: paid <= 0 && !activity?.hasPayment && sale.presale_id === null,
    createdAt: sale.created_at ?? "",
    finishedAt: sale.finished_at,
  };
}

function scheduleOf(sale: SaleRow, unit: SalesUnit): string[] {
  return installmentDates({
    start: scheduleStart({ paymentStartDate: sale.payment_start_date, createdAt: sale.created_at ?? new Date().toISOString(), timeZone: unit.timeZone }),
    frequency: sale.payment_frequency ?? "daily",
    count: sale.installments_count ?? 0,
    paymentDay: sale.payment_day,
  });
}

function toSalesUnit(row: typeof units.$inferSelect): SalesUnit {
  return {
    loanLimit: row.sales_limit ?? 0,
    frequencies: parseFrequencies(row.payment_frequencies_config),
    advanceDays: row.advance_days ?? 0,
    nearLateDays: row.near_late_days ?? 0,
    lateDays: row.late_days ?? 0,
    timeZone: row.timezone,
    canEditCustomer: row.can_edit_customer === 1,
  };
}

function toCustomer(row: Pick<CustomerRow, "id" | "first_name" | "last_name" | "alias" | "document_number" | "consecutive">): SaleCustomer {
  return {
    id: row.id,
    firstName: row.first_name ?? "",
    lastName: row.last_name ?? "",
    alias: row.alias || null,
    documentNumber: row.document_number,
    consecutive: row.consecutive,
  };
}

function toPresale({
  presale,
  customer,
  saleId,
}: {
  presale: typeof presales.$inferSelect;
  customer: CustomerRow | null;
  saleId: string | null;
}): Presale {
  const amount = presale.amount ?? 0;
  return {
    id: presale.id,
    consecutive: presale.consecutive,
    customer: customer ? toCustomer(customer) : null,
    amount,
    total: presale.total_amount ?? amount,
    installments: presale.installments_count || 1,
    interestRate: presale.interest_rate ?? 0,
    frequency: toFrequency(presale.payment_frequency),
    status: toReviewStatus(presale.status),
    rejectReason: presale.reject_reason,
    saleId,
    comments: presale.comments ?? "",
    createdAt: presale.created_at ?? "",
  };
}

function toReviewStatus(value: string | null): ReviewStatus {
  return value === "approved" || value === "rejected" ? value : "pending";
}
