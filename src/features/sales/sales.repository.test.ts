import { eq } from "drizzle-orm";

import type { GeoRecord } from "@/features/geolocation/geo.rules";
import { LocalWriteError } from "@/shared/data/local-write-error";
import {
  customers,
  geoEvents,
  presaleFiles,
  presales,
  saleFiles,
  salePayments,
  sales,
  salesAdvisors,
  saleUnpayments,
  unitCash,
  unitCashMovements,
  units,
  unpaymentReasons,
} from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";
import { cancelPhotoUploads, insertPhotoFiles } from "@/shared/uploads/photo-files";

import { addDays, dateInZone } from "./installments";
import { DEFAULT_SALE_FILTERS } from "./sales.logic";
import { salesRepository as repo } from "./sales.repository";
import type { SaleFilters, SaleInput } from "./sales.types";

// A real in-memory SQLite behind the app's schema (see test-db.ts); the rest is native.
jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));
jest.mock("@/shared/uploads/upload-queue", () => ({ kickUploads: jest.fn() }));
/** Photo copies a failed write threw away (discardOnFailure). */
const mockDiscarded: unknown[] = [];
jest.mock("@/shared/uploads/photo-files", () => ({
  discardOnFailure: jest.fn(async (uploads: unknown[], write: () => Promise<unknown>) => {
    try {
      return await write();
    } catch (error) {
      mockDiscarded.push(...uploads);
      throw error;
    }
  }),
  cancelPhotoUploads: jest.fn(async () => {}),
  preparePhotos: jest.fn(async (uris: string[], folder: string) => uris.map((uri) => ({ id: uri, remotePath: `org/${folder}/${uri}`, mime: "image/webp", size: 1 }))),
  insertPhotoFiles: jest.fn(async (_tx: unknown, uploads: unknown[], insertRow: (upload: unknown) => Promise<unknown>) => {
    for (const upload of uploads) await insertRow(upload);
  }),
  fileRow: (upload: { remotePath: string }, now: string) => ({ id: `file-${upload.remotePath}`, file_path: upload.remotePath, metadata: "{}", created_at: now }),
  resolveFiles: jest.fn(async (files: { id: string; path: string | null }[]) => files.map((file) => ({ id: file.id, uri: file.path ?? "" }))),
}));

const CASH = "cash1";
const OLD_CASH = "cash0";
const TZ = "America/Bogota";
const OPENED_AT = "2026-06-01T08:00:00.000Z";
const BEFORE = "2026-05-01T10:00:00.000Z";
const NOW = new Date().toISOString();
const GEO: GeoRecord = { status: "ok", latitude: 4.6, longitude: -74.1, accuracy: 10, isMocked: false, capturedAt: NOW };
const ALL: SaleFilters = { scope: null, payment: null };

beforeEach(() => {
  mockDiscarded.length = 0;
  jest.mocked(cancelPhotoUploads).mockClear();
});

/**
 * Daily: interest and installments free (defaults 20 % and 10). Weekly: fixed
 * at 10 % and 4. Loans up to 5000.
 */
async function seedBase({ open = true } = {}) {
  await testDb.insert(units).values({
    id: "u1",
    timezone: TZ,
    sales_limit: 5000,
    payment_frequencies_config: JSON.stringify({
      daily: { enabled: true, interest_rate: 20, allow_modify_interest: true, installments_count: 10, allow_modify_installments: true },
      weekly: { enabled: true, interest_rate: 10, allow_modify_interest: false, installments_count: 4, allow_modify_installments: false },
    }),
  });
  await testDb.insert(unitCash).values({ id: CASH, opened_at: OPENED_AT, closed_at: open ? null : NOW });
  await testDb.insert(salesAdvisors).values({ id: "adv1" });
  await testDb.insert(customers).values([
    { id: "c1", first_name: "Ána", last_name: "Pérez", alias: "Anita", document_number: "111", consecutive: 7, is_active: 1 },
    { id: "c2", first_name: "Beto", last_name: "Gómez", document_number: "222", consecutive: 8, is_active: 1 },
  ]);
}

/** A 1000 loan at 20 % (1200) in 10 installments, unpaid, made in the open cash. */
async function addSale(over: Partial<typeof sales.$inferInsert> & { id: string }) {
  await testDb.insert(sales).values({
    customer_id: "c1",
    amount: 1000,
    total_amount: 1200,
    interest_rate: 20,
    installments_count: 10,
    payment_frequency: "daily",
    paid_amount: 0,
    is_active: 1,
    status: "in_progress",
    cash_id: CASH,
    payment_start_date: "2026-06-02",
    created_at: OPENED_AT,
    ...over,
  });
}

/** A payment with its movement in `cashId`. */
async function addPayment(saleId: string, amount: number, { cashId = CASH, date = NOW, id = `p-${saleId}` } = {}) {
  await testDb.insert(unitCashMovements).values({ id: `m-${id}`, cash_id: cashId, type: "income", category: "payment", amount, created_at: date });
  await testDb.insert(salePayments).values({ id, sale_id: saleId, movement_id: `m-${id}`, cash_id: cashId, amount, payment_date: date, payment_method: "cash" });
}

const input = (over: Partial<SaleInput> = {}): SaleInput => ({
  customerId: "c2",
  amount: 1000,
  interestRate: 20,
  installments: 10,
  frequency: "daily",
  paymentDay: null,
  comments: "",
  newPhotos: [],
  removedFileIds: [],
  geo: null,
  ...over,
});

const ids = (items: { id: string }[]) => items.map((item) => item.id);
const list = (filters: SaleFilters = DEFAULT_SALE_FILTERS, search = "", offset = 0) => repo.listSales({ search, filters }, offset);

async function codeOf(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(LocalWriteError);
  return (error as LocalWriteError).code;
}

async function count(table: typeof sales | typeof unitCashMovements | typeof saleFiles | typeof geoEvents | typeof presales) {
  return (await testDb.select().from(table)).length;
}

beforeEach(() => resetTestDb());

describe("listSales: which loans (SALE-01..05)", () => {
  /** made: this cash, unpaid. paid: this cash, with a payment. finished: old cash, paid off here. Two others stay out. */
  async function seedCash() {
    await seedBase();
    await addSale({ id: "made", created_at: "2026-06-01T09:00:00.000Z" });
    await addSale({ id: "paid", customer_id: "c2", paid_amount: 120, created_at: "2026-06-01T10:00:00.000Z" });
    await addPayment("paid", 120);
    await addSale({ id: "finished", cash_id: OLD_CASH, paid_amount: 1200, is_active: 0, finished_at: "2026-06-01T11:00:00.000Z", created_at: BEFORE });
    await addPayment("finished", 1200);
    await addSale({ id: "finishedElsewhere", cash_id: OLD_CASH, paid_amount: 1200, is_active: 0, finished_at: BEFORE, created_at: BEFORE });
    await addPayment("finishedElsewhere", 1200, { cashId: OLD_CASH });
    await addSale({ id: "activeOld", cash_id: OLD_CASH, created_at: BEFORE });
  }

  it("is empty without an open cash (SALE-04)", async () => {
    await seedBase({ open: false });
    await addSale({ id: "made" });
    expect((await list(ALL)).items).toEqual([]);
  });

  it("lists the loans made in the cash and those paid off with a payment in it, newest activity first (SALE-01/02/05)", async () => {
    await seedCash();
    const page = await list(ALL);
    expect(ids(page.items)).toEqual(["finished", "paid", "made"]);
    expect(page.items.map((item) => [item.createdInCash, item.finishedInCash])).toEqual([
      [false, true],
      [true, false],
      [true, false],
    ]);
  });

  it("flags a loan made and paid off in the same cash both ways (SALE-03)", async () => {
    await seedBase();
    await addSale({ id: "both", paid_amount: 1200, is_active: 0, finished_at: NOW });
    await addPayment("both", 1200);
    const [item] = (await list(ALL)).items;
    expect([item.createdInCash, item.finishedInCash]).toEqual([true, true]);
  });

  it("takes one chip per group; a payment chip keeps only this cash's loans (SALE-06..09)", async () => {
    await seedCash();
    expect(ids((await list()).items)).toEqual(["paid", "made"]);
    expect(ids((await list({ scope: "finished", payment: null })).items)).toEqual(["finished"]);
    expect(ids((await list({ scope: null, payment: "withPayment" })).items)).toEqual(["paid"]);
    expect(ids((await list({ scope: null, payment: "withoutPayment" })).items)).toEqual(["made"]);
    expect(ids((await list({ scope: "finished", payment: "withPayment" })).items)).toEqual([]);
  });

  it("searches by name ignoring accents and case, alias, document and consecutive (SALE-12)", async () => {
    await seedCash();
    expect(ids((await list(ALL, "ANA perez")).items)).toEqual(["finished", "made"]);
    expect(ids((await list(ALL, "anita")).items)).toEqual(["finished", "made"]);
    expect(ids((await list(ALL, "222")).items)).toEqual(["paid"]);
    expect(ids((await list(ALL, "8")).items)).toEqual(["paid"]);
    expect((await list(ALL, "nadie")).items).toEqual([]);
  });

  it("loads pages of 30", async () => {
    await seedBase();
    for (let i = 0; i < 31; i++) await addSale({ id: `s${String(i).padStart(2, "0")}` });
    const first = await list();
    expect(first.items).toHaveLength(30);
    expect(first.nextOffset).toBe(30);
    const second = await list(DEFAULT_SALE_FILTERS, "", 30);
    expect(second.items).toHaveLength(1);
    expect(second.nextOffset).toBeNull();
  });

  it("maps rows to the card's fields (SALE-15/16)", async () => {
    await seedCash();
    const items = (await list(ALL)).items;
    const paid = items.find((item) => item.id === "paid");
    expect(paid).toMatchObject({ amount: 1000, total: 1200, paid: 120, installments: 10, interestRate: 20, frequency: "daily", status: "activeWithPayment" });
    expect(paid?.customer).toMatchObject({ firstName: "Beto", lastName: "Gómez", documentNumber: "222", consecutive: 8 });
    expect(items.find((item) => item.id === "finished")?.status).toBe("paidOff");
  });
});

describe("countSales (SALE-10)", () => {
  it("counts made / paid off here, and with or without payment among the made ones", async () => {
    await seedBase();
    await addSale({ id: "made" });
    await addSale({ id: "paid", paid_amount: 120 });
    await addSale({ id: "finished", cash_id: OLD_CASH, paid_amount: 1200, is_active: 0, finished_at: NOW, created_at: BEFORE });
    await addPayment("finished", 1200);
    expect(await repo.countSales()).toEqual({ today: 2, finished: 1, withPayment: 1, withoutPayment: 1 });
  });

  it("is all zeros without an open cash", async () => {
    await seedBase({ open: false });
    await addSale({ id: "made" });
    expect(await repo.countSales()).toEqual({ today: 0, finished: 0, withPayment: 0, withoutPayment: 0 });
  });
});

describe("getSale", () => {
  it("builds the history newest first, with the initial payment and what was left after each (SALE-77..79)", async () => {
    await seedBase();
    await addSale({ id: "s1", initial_paid_amount: 120, paid_amount: 480 });
    await addPayment("s1", 120, { id: "p1", date: "2026-06-02T10:00:00.000Z" });
    await addPayment("s1", 240, { id: "p2", date: "2026-06-03T10:00:00.000Z" });
    await testDb.insert(unpaymentReasons).values({ id: "r1", name: "No estaba", is_active: 1 });
    await testDb.insert(saleUnpayments).values({ id: "u1", sale_id: "s1", reason_id: "r1", cash_id: CASH, comments: "Cerrado", created_at: "2026-06-04T10:00:00.000Z" });

    const sale = await repo.getSale("s1");
    expect(sale?.lastPaymentDate).toBe("2026-06-03T10:00:00.000Z");
    expect(sale?.history).toEqual([
      { kind: "missed", id: "u1", date: "2026-06-04T10:00:00.000Z", reason: "No estaba", comments: "Cerrado" },
      expect.objectContaining({ id: "p2", amount: 240, pendingBalance: 720, pendingInstallments: 6, initial: false }),
      expect.objectContaining({ id: "p1", amount: 120, pendingBalance: 960, pendingInstallments: 8, initial: false }),
      expect.objectContaining({ id: "initial", amount: 120, pendingBalance: 1080, pendingInstallments: 9, initial: true }),
    ]);
  });

  it("is editable only without payments and not from an application (SALE-81)", async () => {
    await seedBase();
    await addSale({ id: "free" });
    await addSale({ id: "fromApplication", presale_id: "p1" });
    await addSale({ id: "withPayment" });
    await addPayment("withPayment", 120);
    expect((await repo.getSale("free"))?.editable).toBe(true);
    expect((await repo.getSale("fromApplication"))?.editable).toBe(false);
    expect((await repo.getSale("withPayment"))?.editable).toBe(false);
  });

  it("lets only the photos added since the cash opened be removed (SALE-94)", async () => {
    await seedBase();
    await addSale({ id: "s1" });
    await testDb.insert(saleFiles).values([
      { id: "old", sale_id: "s1", file_path: "a", created_at: BEFORE },
      { id: "new", sale_id: "s1", file_path: "b", created_at: NOW },
    ]);
    const sale = await repo.getSale("s1");
    expect(sale?.files.map((file) => [file.id, file.removable])).toEqual([
      ["old", false],
      ["new", true],
    ]);
  });

  it("is null when the loan doesn't exist", async () => {
    await seedBase();
    expect(await repo.getSale("nope")).toBeNull();
  });
});

describe("customers", () => {
  it("lists active customers with no unfinished loan, by name (CUST-40)", async () => {
    await seedBase();
    await testDb.insert(customers).values([
      { id: "c3", first_name: "Carla", last_name: "Ruiz", is_active: 0 },
      { id: "c4", first_name: "Abel", last_name: "Mora", is_active: null },
    ]);
    await addSale({ id: "open", customer_id: "c1", cash_id: OLD_CASH });
    await addSale({ id: "done", customer_id: "c2", cash_id: OLD_CASH, finished_at: BEFORE, is_active: 0 });
    expect(ids(await repo.listCustomers())).toEqual(["c4", "c2"]);
  });

  it("tells an active loan, a pending application and a renewal apart (SALE-34/48)", async () => {
    await seedBase();
    expect(await repo.getCustomerLoanState("c1")).toEqual({ hasActiveSale: false, hasPendingApplication: false, isRenewal: false });

    await addSale({ id: "old", cash_id: OLD_CASH, finished_at: BEFORE, is_active: 0 });
    expect(await repo.getCustomerLoanState("c1")).toEqual({ hasActiveSale: false, hasPendingApplication: false, isRenewal: true });

    // Paid off, but made in this cash: still one per cash.
    await addSale({ id: "today", finished_at: NOW, is_active: 0 });
    expect((await repo.getCustomerLoanState("c1")).hasActiveSale).toBe(true);

    await addSale({ id: "unfinished", customer_id: "c2", cash_id: OLD_CASH });
    expect((await repo.getCustomerLoanState("c2")).hasActiveSale).toBe(true);

    await testDb.insert(presales).values({ id: "p1", customer_id: "c1", status: "pending" });
    expect((await repo.getCustomerLoanState("c1")).hasPendingApplication).toBe(true);
  });
});

describe("createSale", () => {
  it("writes the movement, the loan, its photos and where it was made in one go (SALE-47..54)", async () => {
    await seedBase();
    const { id } = await repo.createSale(input({ comments: "Nuevo", newPhotos: ["a.jpg"], geo: GEO }));

    const [movement] = await testDb.select().from(unitCashMovements);
    expect(movement).toMatchObject({ cash_id: CASH, type: "outcome", category: "sale", description: "Venta", amount: 1000, latitude: 4.6 });

    const [sale] = await testDb.select().from(sales).where(eq(sales.id, id));
    expect(sale).toMatchObject({
      customer_id: "c2",
      amount: 1000,
      total_amount: 1200,
      interest_rate: 20,
      installments_count: 10,
      payment_frequency: "daily",
      paid_amount: 0,
      is_active: 1,
      status: "in_progress",
      is_renewal: 0,
      seller_id: "adv1",
      comments: "Nuevo",
      cash_id: CASH,
      movement_id: movement.id,
      payment_start_date: addDays(dateInZone(new Date(), TZ), 1),
    });

    const files = await testDb.select().from(saleFiles);
    expect(files.map((file) => [file.sale_id, file.file_path])).toEqual([[id, "org/sales/a.jpg"]]);
    const [event] = await testDb.select().from(geoEvents);
    expect(event).toMatchObject({ event_type: "sale", ref_id: id, sale_id: id, customer_id: "c2" });
  });

  it("marks a customer's later loan as a renewal (SALE-48)", async () => {
    await seedBase();
    await addSale({ id: "old", customer_id: "c2", cash_id: OLD_CASH, finished_at: BEFORE, is_active: 0 });
    const { id } = await repo.createSale(input());
    const [sale] = await testDb.select().from(sales).where(eq(sales.id, id));
    expect(sale.is_renewal).toBe(1);
  });

  it("needs an open cash (SALE-45)", async () => {
    await seedBase({ open: false });
    expect(await codeOf(repo.createSale(input()))).toBe("cash.not_open");
  });

  it("refuses a customer with an unfinished loan or one made in this cash, writing nothing (SALE-49)", async () => {
    await seedBase();
    await addSale({ id: "unfinished", customer_id: "c2", cash_id: OLD_CASH });
    expect(await codeOf(repo.createSale(input()))).toBe("sale.customer_has_active");
    await addSale({ id: "today", customer_id: "c1", finished_at: NOW, is_active: 0 });
    expect(await codeOf(repo.createSale(input({ customerId: "c1" })))).toBe("sale.customer_has_active");
    expect(await count(unitCashMovements)).toBe(0);
    expect(await count(sales)).toBe(2);
  });

  it("refuses terms out of the unit's policy (SALE-46)", async () => {
    await seedBase();
    expect(await codeOf(repo.createSale(input({ amount: 6000 })))).toBe("sale.out_of_policy");
    expect(await codeOf(repo.createSale(input({ frequency: "weekly", interestRate: 10, installments: 5 })))).toBe("sale.out_of_policy");
    expect(await codeOf(repo.createSale(input({ frequency: "weekly", interestRate: 12, installments: 4 })))).toBe("sale.out_of_policy");
    expect(await codeOf(repo.createSale(input({ frequency: "monthly" })))).toBe("sale.out_of_policy");
    expect(await count(sales)).toBe(0);
  });

  it("leaves nothing behind when the transaction fails midway", async () => {
    await seedBase();
    jest.mocked(insertPhotoFiles).mockRejectedValueOnce(new Error("disk full"));
    await expect(repo.createSale(input({ newPhotos: ["a.jpg"], geo: GEO }))).rejects.toThrow("disk full");
    expect(await count(unitCashMovements)).toBe(0);
    expect(await count(sales)).toBe(0);
    expect(await count(geoEvents)).toBe(0);
    // Their copies would never upload.
    expect(mockDiscarded).toEqual([expect.objectContaining({ remotePath: "org/sales/a.jpg" })]);
  });
});

describe("updateSale", () => {
  async function seedLoan(over: Partial<typeof sales.$inferInsert> = {}) {
    await seedBase();
    await testDb.insert(unitCashMovements).values({ id: "m1", cash_id: CASH, type: "outcome", category: "sale", amount: 1000, created_at: OPENED_AT });
    await addSale({ id: "s1", customer_id: "c2", movement_id: "m1", ...over });
  }

  it("saves the terms with the total recomputed, and the cash movement follows the amount (SALE-91/92)", async () => {
    await seedLoan();
    await repo.updateSale("s1", input({ amount: 1500, interestRate: 10, installments: 15, comments: "Cambio" }));
    const [sale] = await testDb.select().from(sales).where(eq(sales.id, "s1"));
    expect(sale).toMatchObject({ amount: 1500, interest_rate: 10, installments_count: 15, total_amount: 1650, comments: "Cambio" });
    const [movement] = await testDb.select().from(unitCashMovements).where(eq(unitCashMovements.id, "m1"));
    expect(movement.amount).toBe(1500);
  });

  it("removes the photos taken out and adds the new ones", async () => {
    await seedLoan();
    await testDb.insert(saleFiles).values([
      { id: "keep", sale_id: "s1", file_path: "a", created_at: NOW },
      { id: "drop", sale_id: "s1", file_path: "b", created_at: NOW },
    ]);
    await repo.updateSale("s1", input({ removedFileIds: ["drop"], newPhotos: ["c.jpg"] }));
    const files = await testDb.select().from(saleFiles);
    expect(files.map((file) => file.file_path).sort()).toEqual(["a", "org/sales/c.jpg"]);
    // A removed photo not uploaded yet never goes up.
    expect(cancelPhotoUploads).toHaveBeenCalledWith(expect.anything(), [{ path: "b" }]);
  });

  it("refuses a loan with payments (SALE-88)", async () => {
    await seedLoan({ paid_amount: 120 });
    expect(await codeOf(repo.updateSale("s1", input()))).toBe("sale.has_payments");
  });

  it("refuses a loan with a payment row even when its paid amount is still 0 (SALE-88)", async () => {
    await seedLoan();
    await addPayment("s1", 120);
    expect(await codeOf(repo.updateSale("s1", input()))).toBe("sale.has_payments");
  });

  it("refuses a new amount for a loan of another cash, but takes its other terms (SALE-89)", async () => {
    await seedLoan({ cash_id: OLD_CASH });
    expect(await codeOf(repo.updateSale("s1", input({ amount: 1500 })))).toBe("sale.other_cash");
    await repo.updateSale("s1", input({ installments: 12 }));
    const [sale] = await testDb.select().from(sales).where(eq(sales.id, "s1"));
    expect(sale).toMatchObject({ amount: 1000, installments_count: 12 });
  });

  it("refuses terms out of policy and a missing loan (SALE-90)", async () => {
    await seedLoan();
    expect(await codeOf(repo.updateSale("s1", input({ amount: 6000 })))).toBe("sale.out_of_policy");
    expect(await codeOf(repo.updateSale("nope", input()))).toBe("sale.not_found");
    const [sale] = await testDb.select().from(sales).where(eq(sales.id, "s1"));
    expect(sale.amount).toBe(1000);
  });
});

describe("applications", () => {
  it("sends a pending application without a cash, with its photos and location", async () => {
    await seedBase();
    // Out of policy is fine: that's what an application is for.
    const { id } = await repo.createPresale(input({ amount: 6000, newPhotos: ["a.jpg"], geo: GEO }));
    const [row] = await testDb.select().from(presales).where(eq(presales.id, id));
    expect(row).toMatchObject({ customer_id: "c2", status: "pending", amount: 6000, total_amount: 7200, seller_id: "adv1", is_renewal: 0 });
    expect(row.cash_id ?? null).toBeNull();
    const files = await testDb.select().from(presaleFiles);
    expect(files.map((file) => file.file_path)).toEqual(["org/presales/a.jpg"]);
    const [event] = await testDb.select().from(geoEvents);
    expect(event).toMatchObject({ event_type: "presale", ref_id: id, sale_id: null });
  });

  it("refuses a second pending application or a customer with an active loan", async () => {
    await seedBase();
    await testDb.insert(presales).values({ id: "p1", customer_id: "c2", status: "pending" });
    expect(await codeOf(repo.createPresale(input()))).toBe("presale.pending");
    await addSale({ id: "s1", customer_id: "c1" });
    expect(await codeOf(repo.createPresale(input({ customerId: "c1" })))).toBe("sale.customer_has_active");
    expect(await count(presales)).toBe(1);
  });

  it("lists them newest first, with the loan the office made from an approved one", async () => {
    await seedBase();
    await testDb.insert(presales).values([
      { id: "p1", customer_id: "c1", status: "approved", amount: 1000, created_at: BEFORE },
      { id: "p2", customer_id: "c2", status: "rejected", reject_reason: "No", amount: 500, created_at: NOW },
    ]);
    await addSale({ id: "s1", presale_id: "p1" });
    const all = await repo.listPresales();
    expect(all.map((presale) => [presale.id, presale.status, presale.saleId])).toEqual([
      ["p2", "rejected", null],
      ["p1", "approved", "s1"],
    ]);
    expect((await repo.getPresale("p2"))?.rejectReason).toBe("No");
    expect(await repo.getPresale("nope")).toBeNull();
  });
});
