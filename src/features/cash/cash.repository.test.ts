import {
  cashSnapshots,
  movementTypes,
  preMovements,
  presales,
  salePayments,
  sales,
  saleUnpayments,
  unitCash,
  unitCashMovements,
  units,
} from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";

import { cashRepository as repo } from "./cash.repository";

// A real in-memory SQLite behind the app's schema (see test-db.ts); the rest is native.
jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));

const CASH = "cash1";
const NOW = "2026-12-03T10:00:00.000Z";

async function openCash({ initial = 1000 } = {}) {
  await testDb.insert(unitCash).values({
    id: CASH,
    cash_number: 7,
    business_date: "2026-12-03",
    opened_at: NOW,
    closed_at: null,
    initial_amount: initial,
  });
}

async function snapshot(ids: string[], expected = 1000) {
  await testDb.insert(cashSnapshots).values({
    id: "snap1",
    cash_id: CASH,
    expected_sales_to_collect: JSON.stringify(ids),
    expected_collection_amount: expected,
  });
}

/** A payment with its income movement in `cashId`. */
async function addPayment(id: string, saleId: string, amount: number, method = "cash", cashId = CASH) {
  await testDb.insert(unitCashMovements).values({ id: `m-${id}`, cash_id: cashId, type: "income", category: "payment", amount, created_at: NOW });
  await testDb.insert(salePayments).values({ id, sale_id: saleId, movement_id: `m-${id}`, cash_id: cashId, amount, payment_date: NOW, payment_method: method });
}

async function addMovement(id: string, typeId: string, type: "income" | "outcome", amount: number, cashId = CASH) {
  await testDb.insert(unitCashMovements).values({ id, cash_id: cashId, type, movement_type_id: typeId, amount, created_at: NOW });
}

beforeEach(() => resetTestDb());

describe("getCurrent", () => {
  it("is the cash without closed_at, mapped", async () => {
    await openCash();
    expect(await repo.getCurrent()).toEqual({
      id: CASH,
      cashNumber: 7,
      businessDate: "2026-12-03",
      openedAt: NOW,
      initialAmount: 1000,
    });
  });

  it("is null when the cash is closed", async () => {
    await testDb.insert(unitCash).values({ id: CASH, opened_at: NOW, closed_at: NOW, initial_amount: 1000 });
    expect(await repo.getCurrent()).toBeNull();
  });
});

describe("canAutoOpen", () => {
  it("follows units.auto_open_cash", async () => {
    expect(await repo.canAutoOpen()).toBe(false);
    await testDb.insert(units).values({ id: "u1", auto_open_cash: 1 });
    expect(await repo.canAutoOpen()).toBe(true);
  });
});

describe("getSummary", () => {
  it("is zeros without an open cash", async () => {
    expect(await repo.getSummary()).toEqual({
      currentAmount: 0,
      initialAmount: 0,
      collectedAmount: 0,
      expectedCollection: 0,
      progress: 0,
    });
  });

  it("adds incomes and subtracts outcomes of this cash only (HOME-20)", async () => {
    await openCash({ initial: 1000 });
    await addMovement("in", "t-in", "income", 300);
    await addMovement("out", "t-out", "outcome", 100);
    await addMovement("other", "t-in", "income", 999, "old-cash");
    expect((await repo.getSummary()).currentAmount).toBe(1200);
  });

  it("collects cash and electronic payments of the cash against the snapshot (HOME-23/24)", async () => {
    await openCash({ initial: 0 });
    await snapshot(["s1"], 400);
    await addPayment("p1", "s1", 100, "cash");
    await addPayment("p2", "s2", 50, "electronic");
    await addPayment("p3", "s3", 70, "other");
    await addPayment("p4", "s1", 999, "cash", "old-cash");

    const summary = await repo.getSummary();
    expect(summary.collectedAmount).toBe(150);
    expect(summary.expectedCollection).toBe(400);
    expect(summary.progress).toBeCloseTo(0.375);
    // The payments' movements are incomes of the cash.
    expect(summary.currentAmount).toBe(220);
  });

  it("has no progress without a snapshot", async () => {
    await openCash();
    await addPayment("p1", "s1", 100);
    expect(await repo.getSummary()).toMatchObject({ expectedCollection: 0, progress: 0 });
  });
});

describe("getCloseCheck", () => {
  it("is zeros without an open cash", async () => {
    await testDb.insert(presales).values({ id: "ps1", status: "pending" });
    expect(await repo.getCloseCheck()).toEqual({
      expectedVisits: 0,
      actualVisits: 0,
      pendingExpenseRequests: 0,
      pendingLoanApplications: 0,
    });
  });

  it("counts a scheduled loan as visited once, by payment or missed payment of the cash", async () => {
    await openCash();
    await snapshot(["s1", "s2", "s3", "s4"]);
    await addPayment("p1", "s1", 100);
    await addPayment("p1b", "s1", 100);
    await testDb.insert(saleUnpayments).values([
      { id: "u2", sale_id: "s2", cash_id: CASH, created_at: NOW },
      { id: "u3", sale_id: "s3", cash_id: "old-cash", created_at: NOW },
    ]);
    // Not in the snapshot: no visit.
    await addPayment("p9", "s9", 100);

    expect(await repo.getCloseCheck()).toMatchObject({ expectedVisits: 4, actualVisits: 2 });
  });

  it("counts requests not approved or rejected; expense requests of the cash only", async () => {
    await openCash();
    await testDb.insert(preMovements).values([
      { id: "r1", cash_id: CASH, status: "pending" },
      { id: "r2", cash_id: CASH, status: null },
      { id: "r3", cash_id: CASH, status: "approved" },
      { id: "r4", cash_id: CASH, status: "rejected" },
      { id: "r5", cash_id: "old-cash", status: "pending" },
    ]);
    await testDb.insert(presales).values([
      { id: "ps1", cash_id: CASH, status: "pending" },
      { id: "ps2", cash_id: "old-cash", status: "pending" },
      { id: "ps3", cash_id: CASH, status: "approved" },
    ]);

    expect(await repo.getCloseCheck()).toMatchObject({ pendingExpenseRequests: 2, pendingLoanApplications: 2 });
  });
});

describe("getCloseSummary", () => {
  it("is zeros without an open cash", async () => {
    expect(await repo.getCloseSummary()).toMatchObject({
      currentAmount: 0,
      expectedVisits: 0,
      newLoans: { count: 0, amount: 0 },
      renewedLoans: { count: 0, amount: 0 },
      collectedExtra: 0,
      incomes: [],
      outcomes: [],
    });
  });

  it("splits loans of the cash by renewal, with the lent amount (CASH-20)", async () => {
    await openCash();
    await testDb.insert(sales).values([
      { id: "n1", cash_id: CASH, amount: 100, total_amount: 120, is_renewal: 0 },
      { id: "n2", cash_id: CASH, amount: 200, total_amount: 240, is_renewal: null },
      { id: "r1", cash_id: CASH, amount: 500, total_amount: 600, is_renewal: 1 },
      { id: "old", cash_id: "old-cash", amount: 900, is_renewal: 0 },
    ]);

    expect(await repo.getCloseSummary()).toMatchObject({
      newLoans: { count: 2, amount: 300 },
      renewedLoans: { count: 1, amount: 500 },
    });
  });

  it("splits payments by method; extra is what's outside the snapshot (CASH-24/25)", async () => {
    await openCash();
    await snapshot(["s1"]);
    await addPayment("p1", "s1", 100, "cash");
    await addPayment("p2", "s2", 40, "cash");
    await addPayment("p3", "s3", 60, "electronic");

    expect(await repo.getCloseSummary()).toMatchObject({
      collectedAmount: 200,
      collectedCash: 140,
      collectedElectronic: 60,
      collectedExtra: 100,
      expectedVisits: 1,
      actualVisits: 1,
    });
  });

  it("groups typed movements by type id, incomes and expenses + withdrawals (CASH-21)", async () => {
    await openCash();
    await testDb.insert(movementTypes).values([
      { id: "t-inv", name: "Inversión", category: "income" },
      { id: "t-gas1", name: "Gasolina", category: "expense" },
      // Same name, another type: its own line.
      { id: "t-gas2", name: "Gasolina", category: "expense" },
      { id: "t-ret", name: "Retiro", category: "withdrawal" },
    ]);
    await addMovement("m1", "t-inv", "income", 500);
    await addMovement("m2", "t-gas1", "outcome", 30);
    await addMovement("m3", "t-gas1", "outcome", 20);
    await addMovement("m4", "t-gas2", "outcome", 10);
    await addMovement("m5", "t-ret", "outcome", 100);
    await addMovement("m6", "t-ret", "outcome", 999, "old-cash");
    // Payments have no type: left out.
    await addPayment("p1", "s1", 100);

    const { incomes, outcomes } = await repo.getCloseSummary();
    expect(incomes).toEqual([{ id: "t-inv", name: "Inversión", count: 1, amount: 500 }]);
    expect(outcomes).toEqual([
      { id: "t-ret", name: "Retiro", count: 1, amount: 100 },
      { id: "t-gas1", name: "Gasolina", count: 2, amount: 50 },
      { id: "t-gas2", name: "Gasolina", count: 1, amount: 10 },
    ]);
  });
});
