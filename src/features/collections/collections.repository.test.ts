import { eq } from "drizzle-orm";

import type { GeoRecord } from "@/features/geolocation/geo.rules";
import { LocalWriteError } from "@/shared/data/local-write-error";
import {
  cashSnapshots,
  customers,
  geoEvents,
  paymentApprovals,
  presales,
  salePayments,
  sales,
  saleUnpayments,
  unitCash,
  unitCashMovementFiles,
  unitCashMovements,
  units,
  unpaymentReasons,
} from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";
import { cancelPhotoUploads, insertPhotoFiles } from "@/shared/uploads/photo-files";

import { DEFAULT_COLLECTION_FILTERS } from "./collections.logic";
import { collectionsRepository as repo } from "./collections.repository";
import type { CollectionFilters } from "./collections.types";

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
  preparePhotos: jest.fn(async (uris: string[]) => uris.map((uri) => ({ id: uri, remotePath: `org/sale_payments/${uri}`, mime: "image/webp", size: 1 }))),
  insertPhotoFiles: jest.fn(async (_tx: unknown, uploads: unknown[], insertRow: (upload: unknown) => Promise<unknown>) => {
    for (const upload of uploads) await insertRow(upload);
  }),
  fileRow: (upload: { remotePath: string }, now: string) => ({ id: `file-${upload.remotePath}`, file_path: upload.remotePath, metadata: "{}", created_at: now }),
  resolveFiles: jest.fn(async () => []),
}));

const CASH = "cash1";
const NOW = new Date().toISOString();
const GEO: GeoRecord = { status: "ok", latitude: 4.6, longitude: -74.1, accuracy: 10, isMocked: false, capturedAt: NOW };
const ALL: CollectionFilters = { statuses: [], frequencies: [], unscheduled: false };

beforeEach(() => {
  mockDiscarded.length = 0;
  jest.mocked(cancelPhotoUploads).mockClear();
});

/** Daily loans may cover 3 installments per payment without a code. */
async function seedBase({ limit = 3, open = true } = {}) {
  await testDb.insert(units).values({
    id: "u1",
    timezone: "America/Bogota",
    payment_frequencies_config: JSON.stringify({
      daily: { enabled: true, interest_rate: 0, installments_count: 10, max_payment_limit: limit },
      weekly: { enabled: true, interest_rate: 0, installments_count: 10 },
    }),
  });
  await testDb.insert(unitCash).values({ id: CASH, opened_at: NOW, closed_at: open ? null : NOW });
  await addCustomer("c1", "Ana", "Pérez");
}

async function addCustomer(id: string, firstName: string, lastName: string) {
  await testDb.insert(customers).values({ id, first_name: firstName, last_name: lastName, document_number: `doc-${id}` });
}

/** A 1000 loan in 10 installments of 100, unpaid, made long before the cash. */
async function addSale(over: Partial<typeof sales.$inferInsert> & { id: string }) {
  await testDb.insert(sales).values({
    customer_id: "c1",
    amount: 1000,
    total_amount: 1000,
    installments_count: 10,
    payment_frequency: "daily",
    paid_amount: 0,
    is_active: 1,
    status: "in_progress",
    payment_start_date: "2026-01-02",
    created_at: "2026-01-01T00:00:00.000Z",
    ...over,
  });
}

async function snapshot(ids: string[]) {
  await testDb.insert(cashSnapshots).values({ id: "snap1", cash_id: CASH, expected_sales_to_collect: JSON.stringify(ids) });
}

/** A payment already recorded, with its movement and a photo, in `cashId`. */
async function addPayment(saleId: string, amount: number, cashId = CASH) {
  await testDb.insert(unitCashMovements).values({ id: `m-${saleId}`, cash_id: cashId, type: "income", category: "payment", amount, created_at: NOW });
  await testDb.insert(unitCashMovementFiles).values({ id: `f-${saleId}`, movement_id: `m-${saleId}`, file_path: "x" });
  await testDb.insert(salePayments).values({ id: `p-${saleId}`, sale_id: saleId, movement_id: `m-${saleId}`, cash_id: cashId, amount, payment_date: NOW, payment_method: "cash" });
}

async function addUnpayment(saleId: string, cashId = CASH) {
  await testDb.insert(saleUnpayments).values({ id: `u-${saleId}`, sale_id: saleId, cash_id: cashId, created_at: NOW });
}

async function addApproval(id: string, saleId: string, over: Partial<typeof paymentApprovals.$inferInsert> = {}) {
  await testDb.insert(paymentApprovals).values({ id, sale_id: saleId, cash_id: CASH, status: "approved", code: "1234", amount: 400, count: 4, is_used: 0, ...over });
}

const pay = (over: Partial<Parameters<typeof repo.registerPayment>[0]> = {}) =>
  repo.registerPayment({ saleId: "s1", amount: 100, method: "cash", approvalKey: null, newPhotos: [], geo: null, ...over });

async function saleRow(id: string) {
  const [row] = await testDb.select().from(sales).where(eq(sales.id, id));
  return row;
}

async function codeOf(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(LocalWriteError);
  return (error as LocalWriteError).code;
}

beforeEach(() => resetTestDb());

describe("listCollections: the route", () => {
  it("is empty without an open cash or without a snapshot (COLL-01/02)", async () => {
    await seedBase({ open: false });
    await addSale({ id: "s1" });
    expect((await repo.listCollections({ search: "", filters: ALL }, 0)).items).toEqual([]);

    resetTestDb();
    await seedBase();
    await addSale({ id: "s1" });
    expect((await repo.listCollections({ search: "", filters: ALL }, 0)).items).toEqual([]);
  });

  it("is the snapshot plus the loans paid in this cash, and skips loans without a customer (COLL-03/04)", async () => {
    await seedBase();
    await addSale({ id: "planned" });
    await addSale({ id: "paid-extra", paid_amount: 100 });
    await addSale({ id: "elsewhere" });
    await addSale({ id: "orphan", customer_id: "gone" });
    await addSale({ id: "paid-before", paid_amount: 100 });
    await addPayment("paid-extra", 100);
    await addPayment("paid-before", 100, "old-cash");
    await snapshot(["planned", "orphan"]);

    const { items } = await repo.listCollections({ search: "", filters: ALL }, 0);
    expect(items.map((item) => item.id).sort()).toEqual(["paid-extra", "planned"]);
    expect(items.find((item) => item.id === "planned")?.scheduled).toBe(true);
    expect(items.find((item) => item.id === "paid-extra")?.scheduled).toBe(false);
  });

  it("orders by route_order, those without it last by creation (COLL-09)", async () => {
    await seedBase();
    await addSale({ id: "late-b", route_order: 2 });
    await addSale({ id: "first", route_order: 1 });
    await addSale({ id: "no-order-old", created_at: "2026-01-01T00:00:00.000Z" });
    await addSale({ id: "no-order-new", created_at: "2026-02-01T00:00:00.000Z" });
    await snapshot(["no-order-new", "late-b", "no-order-old", "first"]);

    const { items } = await repo.listCollections({ search: "", filters: ALL }, 0);
    expect(items.map((item) => item.id)).toEqual(["first", "late-b", "no-order-old", "no-order-new"]);
  });

  it("pages by 30 (COLL-20)", async () => {
    await seedBase();
    const ids = Array.from({ length: 31 }, (_, i) => `s${String(i).padStart(2, "0")}`);
    for (const id of ids) await addSale({ id });
    await snapshot(ids);

    const first = await repo.listCollections({ search: "", filters: ALL }, 0);
    expect(first.items).toHaveLength(30);
    expect(first.nextOffset).toBe(30);
    const second = await repo.listCollections({ search: "", filters: ALL }, 30);
    expect(second.items).toHaveLength(1);
    expect(second.nextOffset).toBeNull();
  });
});

describe("listCollections: status and filters", () => {
  async function seedStatuses() {
    await seedBase();
    await addSale({ id: "pending" });
    await addSale({ id: "paid", paid_amount: 100 });
    await addSale({ id: "unpaid" });
    await addSale({ id: "cancelled", paid_amount: 1000 });
    await addSale({ id: "unpaid-old-cash" });
    await addPayment("paid", 100);
    await addUnpayment("unpaid");
    await addUnpayment("unpaid-old-cash", "old-cash");
    await snapshot(["pending", "paid", "unpaid", "cancelled", "unpaid-old-cash"]);
  }
  const statusOf = async (filters: CollectionFilters) =>
    Object.fromEntries((await repo.listCollections({ search: "", filters }, 0)).items.map((item) => [item.id, item.collectionStatus]));

  it("tells cancelled, paid, missed and pending apart; a missed payment counts by cash (COLL-05/07)", async () => {
    await seedStatuses();
    expect(await statusOf(ALL)).toEqual({
      pending: "pending",
      paid: "paid",
      unpaid: "unpaid",
      cancelled: "cancelled",
      "unpaid-old-cash": "pending",
    });
  });

  it("opens on pending only (COLL-11) and ORs a group's picks (COLL-13)", async () => {
    await seedStatuses();
    expect(Object.keys(await statusOf(DEFAULT_COLLECTION_FILTERS)).sort()).toEqual(["pending", "unpaid-old-cash"]);
    expect(Object.keys(await statusOf({ ...ALL, statuses: ["paid", "unpaid"] })).sort()).toEqual(["paid", "unpaid"]);
  });

  it("filters by frequency; a loan without one drops out (COLL-13/14)", async () => {
    await seedBase();
    await addSale({ id: "d", payment_frequency: "daily" });
    await addSale({ id: "w", payment_frequency: "weekly" });
    await addSale({ id: "none", payment_frequency: null });
    await snapshot(["d", "w", "none"]);
    const ids = async (frequencies: CollectionFilters["frequencies"]) =>
      (await repo.listCollections({ search: "", filters: { ...ALL, frequencies } }, 0)).items.map((item) => item.id).sort();
    expect(await ids(["weekly"])).toEqual(["w"]);
    expect(await ids(["daily", "weekly"])).toEqual(["d", "w"]);
    expect(await ids([])).toEqual(["d", "none", "w"]);
  });

  it("searches by name, ignoring accents and case, or by document (COLL-12)", async () => {
    await seedBase();
    await addCustomer("c2", "Beto", "Gómez");
    await addSale({ id: "ana" });
    await addSale({ id: "beto", customer_id: "c2" });
    await snapshot(["ana", "beto"]);
    const find = async (search: string) => (await repo.listCollections({ search, filters: ALL }, 0)).items.map((item) => item.id);
    expect(await find("PEREZ")).toEqual(["ana"]);
    expect(await find("gomez")).toEqual(["beto"]);
    expect(await find("doc-c2")).toEqual(["beto"]);
    expect(await find("nadie")).toEqual([]);
  });

  it("'No programados' lists active loans outside the route, and ones paid here that it didn't plan (COLL-16/17)", async () => {
    await seedBase();
    await addSale({ id: "planned" });
    await addSale({ id: "outside" });
    await addSale({ id: "outside-inactive", is_active: 0 });
    await addSale({ id: "outside-paid", is_active: 0, paid_amount: 100 });
    await addPayment("outside-paid", 100);
    await snapshot(["planned"]);

    const { items } = await repo.listCollections({ search: "", filters: { ...ALL, unscheduled: true } }, 0);
    expect(items.map((item) => item.id).sort()).toEqual(["outside", "outside-paid"]);
  });
});

describe("countCollections (COLL-18)", () => {
  it("counts the searched set by status, frequency and outside the route", async () => {
    await seedBase();
    await addCustomer("c2", "Beto", "Gómez");
    await addSale({ id: "a" });
    await addSale({ id: "b", payment_frequency: "weekly", paid_amount: 100 });
    await addSale({ id: "c", customer_id: "c2" });
    await addSale({ id: "outside" });
    await addPayment("b", 100);
    await snapshot(["a", "b", "c"]);

    const all = await repo.countCollections("", false);
    // With the chip off, only the route is counted: "outside" isn't in the list.
    expect(all.statuses).toEqual({ pending: 2, paid: 1, unpaid: 0, cancelled: 0 });
    expect(all.frequencies).toMatchObject({ daily: 2, weekly: 1 });
    expect(all.unscheduled).toBe(1);

    const searched = await repo.countCollections("ana", false);
    expect(searched.statuses.pending).toBe(1);

    // With "No programados" on, only the loans outside the route are counted.
    const outside = await repo.countCollections("", true);
    expect(outside.statuses.pending).toBe(1);
  });
});

describe("getPaymentSale", () => {
  it("gives what the pay screen needs: paid here, the unit's limit, lock and open approvals", async () => {
    await seedBase({ limit: 3 });
    await addSale({ id: "s1", paid_amount: 100 });
    await addPayment("s1", 100);
    await addApproval("open", "s1");
    await addApproval("used", "s1", { is_used: 1 });
    await addApproval("rejected", "s1", { status: "rejected" });

    const data = await repo.getPaymentSale("s1");
    expect(data?.paidInCash).toBe(100);
    expect(data?.maxPaymentLimit).toBe(3);
    expect(data?.lock).toBeNull();
    expect(data?.approvals.map((a) => a.id)).toEqual(["open"]);
    expect(await repo.getPaymentSale("nope")).toBeNull();
  });

  it("locks a finished loan once the customer has a newer loan or a pending application (COLL-36)", async () => {
    await seedBase();
    await addSale({ id: "s1", finished_at: NOW, is_active: 0 });
    expect((await repo.getPaymentSale("s1"))?.lock).toBeNull();

    await testDb.insert(presales).values({ id: "p1", customer_id: "c1", status: "pending" });
    expect((await repo.getPaymentSale("s1"))?.lock).toBe("pendingApplication");

    await addSale({ id: "s2", created_at: "2026-03-01T00:00:00.000Z" });
    expect((await repo.getPaymentSale("s1"))?.lock).toBe("renewed");
    // An unfinished loan is never locked.
    expect((await repo.getPaymentSale("s2"))?.lock).toBeNull();
  });
});

describe("registerPayment: validations (COLL-44)", () => {
  it("needs an open cash", async () => {
    await seedBase({ open: false });
    await addSale({ id: "s1" });
    expect(await codeOf(pay())).toBe("cash.not_open");
  });

  it("needs the loan to exist", async () => {
    await seedBase();
    expect(await codeOf(pay({ saleId: "nope" }))).toBe("sale.not_found");
  });

  it("refuses a locked loan", async () => {
    await seedBase();
    await addSale({ id: "s1", finished_at: NOW, is_active: 0, paid_amount: 1000 });
    await addSale({ id: "s2", created_at: "2026-03-01T00:00:00.000Z" });
    expect(await codeOf(pay())).toBe("payment.renewed");
  });

  it("refuses zero and negative amounts", async () => {
    await seedBase();
    await addSale({ id: "s1" });
    expect(await codeOf(pay({ amount: 0 }))).toBe("payment.amount_min");
    expect(await codeOf(pay({ amount: -5 }))).toBe("payment.amount_min");
  });

  it("refuses more than is owed, counting what this cash already took (COLL-25)", async () => {
    await seedBase({ limit: 0 });
    await addSale({ id: "s1", paid_amount: 400 });
    expect(await codeOf(pay({ amount: 601 }))).toBe("payment.amount_max");
    // Taking 300 of the 400 paid already was today's: the cash may still take up to 600 + 300.
    await addPayment("s1", 300);
    await pay({ amount: 900 });
    expect((await saleRow("s1"))?.paid_amount).toBe(1000);
  });

  it("changes nothing when it refuses", async () => {
    await seedBase();
    await addSale({ id: "s1" });
    await codeOf(pay({ amount: 5000 }));
    expect(await testDb.select().from(salePayments)).toEqual([]);
    expect(await testDb.select().from(unitCashMovements)).toEqual([]);
    expect((await saleRow("s1"))?.paid_amount).toBe(0);
  });
});

describe("registerPayment: the write (COLL-46..49)", () => {
  it("records the movement, the payment, the loan and where it was made", async () => {
    await seedBase();
    await addSale({ id: "s1" });
    const { id } = await pay({ amount: 300, method: "electronic", geo: GEO, newPhotos: ["a.webp", "b.webp"] });

    const [movement] = await testDb.select().from(unitCashMovements);
    expect(movement).toMatchObject({ cash_id: CASH, type: "income", category: "payment", description: "Pago de venta", amount: 300, latitude: 4.6, longitude: -74.1 });
    const [payment] = await testDb.select().from(salePayments);
    expect(payment).toMatchObject({ id, sale_id: "s1", movement_id: movement.id, cash_id: CASH, amount: 300, payment_method: "electronic" });
    expect(await saleRow("s1")).toMatchObject({ paid_amount: 300, status: "in_progress", is_active: 1, finished_at: null });
    expect(await testDb.select().from(unitCashMovementFiles)).toHaveLength(2);
    const [event] = await testDb.select().from(geoEvents);
    expect(event).toMatchObject({ event_type: "payment", ref_id: id, sale_id: "s1", customer_id: "c1" });
  });

  it("stores no coordinates or geo event when there is no location", async () => {
    await seedBase();
    await addSale({ id: "s1" });
    await pay();
    const [movement] = await testDb.select().from(unitCashMovements);
    expect(movement.latitude).toBeNull();
    expect(await testDb.select().from(geoEvents)).toEqual([]);
  });

  it("pays the loan off when the balance reaches zero", async () => {
    await seedBase({ limit: 0 });
    await addSale({ id: "s1", paid_amount: 400 });
    await pay({ amount: 600 });
    expect(await saleRow("s1")).toMatchObject({ paid_amount: 1000, status: "completed", is_active: 0 });
    expect((await saleRow("s1"))?.finished_at).not.toBeNull();
  });

  it("replaces this cash's payment and missed payment, reopening the loan (COLL-45)", async () => {
    await seedBase({ limit: 0 });
    // Paid off today by one payment, and a missed payment of the same cash.
    await addSale({ id: "s1", paid_amount: 1000, finished_at: NOW, is_active: 0, status: "completed" });
    await addPayment("s1", 1000);
    await addUnpayment("s1");

    await pay({ amount: 200 });

    expect(await testDb.select().from(salePayments).where(eq(salePayments.id, "p-s1"))).toEqual([]);
    expect(await testDb.select().from(unitCashMovements).where(eq(unitCashMovements.id, "m-s1"))).toEqual([]);
    expect(await testDb.select().from(unitCashMovementFiles).where(eq(unitCashMovementFiles.id, "f-s1"))).toEqual([]);
    expect(cancelPhotoUploads).toHaveBeenCalledWith(expect.anything(), [{ path: "x" }]);
    expect(await testDb.select().from(saleUnpayments)).toEqual([]);
    expect(await saleRow("s1")).toMatchObject({ paid_amount: 200, status: "in_progress", is_active: 1, finished_at: null });
    expect(await testDb.select().from(salePayments)).toHaveLength(1);
  });

  it("keeps payments and missed payments of other cashes and loans", async () => {
    await seedBase({ limit: 0 });
    await addSale({ id: "s1", paid_amount: 100 });
    await addSale({ id: "s2", paid_amount: 100 });
    await addPayment("s1", 100, "old-cash");
    await addPayment("s2", 100);
    await addUnpayment("s1", "old-cash");

    await pay({ amount: 100 });

    expect((await saleRow("s1"))?.paid_amount).toBe(200);
    expect((await saleRow("s2"))?.paid_amount).toBe(100);
    expect(await testDb.select().from(salePayments)).toHaveLength(3);
    expect(await testDb.select().from(saleUnpayments)).toHaveLength(1);
  });

  it("leaves nothing behind when the transaction fails midway", async () => {
    await seedBase();
    await addSale({ id: "s1", paid_amount: 100 });
    await addPayment("s1", 100);
    (insertPhotoFiles as jest.Mock).mockRejectedValueOnce(new Error("disk full"));

    await expect(pay({ amount: 200 })).rejects.toThrow("disk full");

    // The old payment is still there, and the loan as it was.
    expect(await testDb.select().from(salePayments)).toHaveLength(1);
    expect((await testDb.select().from(salePayments))[0].id).toBe("p-s1");
    expect(await saleRow("s1")).toMatchObject({ paid_amount: 100 });
    expect(await testDb.select().from(unitCashMovements)).toHaveLength(1);
  });

  it("deletes the photo copies of a refused payment", async () => {
    await seedBase();
    await addSale({ id: "s1" });

    expect(await codeOf(pay({ amount: 5000, newPhotos: ["a.webp"] }))).toBe("payment.amount_max");

    expect(mockDiscarded).toEqual([expect.objectContaining({ remotePath: "org/sale_payments/a.webp" })]);
  });
});

describe("registerPayment: approval codes (COLL-38/43)", () => {
  // 1000 in 10 installments of 100; the unit's limit is 3 installments per payment.
  beforeEach(async () => {
    await seedBase({ limit: 3 });
    await addSale({ id: "s1" });
    await addSale({ id: "s2", customer_id: "c1" });
  });

  it("needs no code up to the limit", async () => {
    await pay({ amount: 300 });
    expect((await saleRow("s1"))?.paid_amount).toBe(300);
  });

  it("refuses past the limit without a code", async () => {
    expect(await codeOf(pay({ amount: 400 }))).toBe("payment.invalid_key");
    expect((await saleRow("s1"))?.paid_amount).toBe(0);
  });

  it("refuses a code that isn't approved, isn't of this loan, or is for another amount", async () => {
    await addApproval("pending", "s1", { status: "pending", code: "1111" });
    await addApproval("other-loan", "s2", { code: "2222" });
    await addApproval("far-amount", "s1", { code: "3333", amount: 900 });
    for (const key of ["1111", "2222", "3333", "0000"]) {
      expect(await codeOf(pay({ amount: 400, approvalKey: key }))).toBe("payment.invalid_key");
    }
  });

  it("accepts an approved code for about that amount (±1) and marks it used", async () => {
    await addApproval("ok", "s1", { code: "1234", amount: 400 });
    await pay({ amount: 400.5, approvalKey: "1234" });
    const [approval] = await testDb.select().from(paymentApprovals).where(eq(paymentApprovals.id, "ok"));
    expect(approval.is_used).toBe(1);
  });

  it("refuses a used code the second time (LI-252)", async () => {
    await addApproval("ok", "s1", { code: "1234", amount: 400 });
    await pay({ amount: 400, approvalKey: "1234" });
    expect(await codeOf(pay({ amount: 400, approvalKey: "1234" }))).toBe("payment.invalid_key");
  });

  it("keeps the code unused when the payment fails", async () => {
    await addApproval("ok", "s1", { code: "1234", amount: 400 });
    (insertPhotoFiles as jest.Mock).mockRejectedValueOnce(new Error("disk full"));
    await expect(pay({ amount: 400, approvalKey: "1234" })).rejects.toThrow();
    const [approval] = await testDb.select().from(paymentApprovals).where(eq(paymentApprovals.id, "ok"));
    expect(approval.is_used).toBe(0);
  });

  it("applies no limit when the unit sets none", async () => {
    resetTestDb();
    await seedBase({ limit: 0 });
    await addSale({ id: "s1" });
    await pay({ amount: 900 });
    expect((await saleRow("s1"))?.paid_amount).toBe(900);
  });
});

describe("requestApproval (COLL-40)", () => {
  beforeEach(async () => {
    await seedBase();
    await addSale({ id: "s1" });
  });
  const requests = () => testDb.select().from(paymentApprovals);

  it("asks the office, with a 4-digit code (the server's column is NOT NULL)", async () => {
    await repo.requestApproval({ saleId: "s1", count: 4, amount: 400 });
    const [request] = await requests();
    expect(request).toMatchObject({ sale_id: "s1", cash_id: CASH, status: "pending", count: 4, amount: 400 });
    expect(request.code).toMatch(/^\d{4}$/);
  });

  it("sends only the columns the server takes on that insert, and every NOT NULL one", async () => {
    await repo.requestApproval({ saleId: "s1", count: 4, amount: 400 });
    const [request] = await requests();
    const sent = Object.entries(request).filter(([, value]) => value !== null && value !== undefined).map(([key]) => key).sort();
    // komerza-api upload_v2_tables.go writePaymentApprovals PUT (+ `id`); `code` is NOT NULL in the table.
    expect(sent).toEqual(["amount", "cash_id", "code", "count", "created_at", "id", "sale_id", "status", "updated_at"]);
  });

  it("doesn't ask twice for about the same amount, but does for another", async () => {
    await repo.requestApproval({ saleId: "s1", count: 4, amount: 400 });
    await repo.requestApproval({ saleId: "s1", count: 4, amount: 400.05 });
    expect(await requests()).toHaveLength(1);
    await repo.requestApproval({ saleId: "s1", count: 5, amount: 500 });
    expect(await requests()).toHaveLength(2);
  });

  it("needs an open cash", async () => {
    resetTestDb();
    await seedBase({ open: false });
    expect(await codeOf(repo.requestApproval({ saleId: "s1", count: 4, amount: 400 }))).toBe("cash.not_open");
  });
});

describe("listUnpaymentReasons (COLL-53)", () => {
  it("lists the active reasons by name", async () => {
    await testDb.insert(unpaymentReasons).values([
      { id: "r2", name: "Viajó", is_active: 1 },
      { id: "r1", name: "Ausente", is_active: 1 },
      { id: "r3", name: "Vieja", is_active: 0 },
    ]);
    expect(await repo.listUnpaymentReasons()).toEqual([
      { id: "r1", name: "Ausente" },
      { id: "r2", name: "Viajó" },
    ]);
  });
});

describe("registerUnpayment (COLL-54..56)", () => {
  const miss = (over: Partial<Parameters<typeof repo.registerUnpayment>[0]> = {}) =>
    repo.registerUnpayment({ saleId: "s1", reasonId: "r1", comments: "no estaba", geo: null, ...over });

  it("needs an open cash, an existing loan and an unlocked one", async () => {
    await seedBase({ open: false });
    await addSale({ id: "s1" });
    expect(await codeOf(miss())).toBe("cash.not_open");

    resetTestDb();
    await seedBase();
    expect(await codeOf(miss({ saleId: "nope" }))).toBe("sale.not_found");

    await addSale({ id: "s1", finished_at: NOW, is_active: 0 });
    await addSale({ id: "s2", created_at: "2026-03-01T00:00:00.000Z" });
    expect(await codeOf(miss())).toBe("payment.renewed");
  });

  it("records the reason, comments and where it was made", async () => {
    await seedBase();
    await addSale({ id: "s1" });
    const { id } = await miss({ geo: GEO });

    const [row] = await testDb.select().from(saleUnpayments);
    expect(row).toMatchObject({ id, sale_id: "s1", reason_id: "r1", cash_id: CASH, comments: "no estaba", latitude: 4.6, longitude: -74.1 });
    const [event] = await testDb.select().from(geoEvents);
    expect(event).toMatchObject({ event_type: "unpayment", ref_id: id, sale_id: "s1" });
  });

  it("replaces this cash's missed payment and payment, and gives the money back (COLL-55)", async () => {
    await seedBase();
    await addSale({ id: "s1", paid_amount: 1000, finished_at: NOW, is_active: 0, status: "completed" });
    await addPayment("s1", 1000);
    await addUnpayment("s1");

    await miss();

    expect(await testDb.select().from(salePayments)).toEqual([]);
    expect(await testDb.select().from(unitCashMovements)).toEqual([]);
    expect(await testDb.select().from(unitCashMovementFiles)).toEqual([]);
    expect(await testDb.select().from(saleUnpayments)).toHaveLength(1);
    expect((await testDb.select().from(saleUnpayments))[0].id).not.toBe("u-s1");
    expect(await saleRow("s1")).toMatchObject({ paid_amount: 0, status: "in_progress", is_active: 1, finished_at: null });
  });

  it("keeps what other cashes recorded", async () => {
    await seedBase();
    await addSale({ id: "s1", paid_amount: 100 });
    await addPayment("s1", 100, "old-cash");
    await addUnpayment("s1", "old-cash");
    await miss();
    expect(await testDb.select().from(salePayments)).toHaveLength(1);
    expect(await testDb.select().from(saleUnpayments)).toHaveLength(2);
    expect((await saleRow("s1"))?.paid_amount).toBe(100);
  });
});
