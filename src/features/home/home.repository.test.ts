import {
  customers,
  movementTypes,
  salePayments,
  sales,
  saleUnpayments,
  unitCash,
  unitCashMovements,
} from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";

import { homeRepository as repo } from "./home.repository";

// A real in-memory SQLite behind the app's schema (see test-db.ts); the rest is native.
jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));

const CASH = "cash1";
const at = (minute: number) => `2026-12-03T10:${String(minute).padStart(2, "0")}:00.000Z`;

async function seed() {
  await testDb.insert(unitCash).values({ id: CASH, opened_at: at(0), closed_at: null, initial_amount: 0 });
  await testDb.insert(customers).values({ id: "c1", first_name: "Ana", last_name: "Pérez" });
  await testDb.insert(sales).values({ id: "s1", customer_id: "c1", cash_id: "old-cash", amount: 1000, total_amount: 1200 });
}

async function addPayment(id: string, minute: number, cashId = CASH) {
  await testDb.insert(unitCashMovements).values({ id: `m-${id}`, cash_id: cashId, type: "income", category: "payment", amount: 100, created_at: at(minute) });
  await testDb.insert(salePayments).values({ id, sale_id: "s1", movement_id: `m-${id}`, cash_id: cashId, amount: 100, payment_date: at(minute) });
}

beforeEach(() => resetTestDb());

describe("listRecentActivity", () => {
  it("is empty without an open cash", async () => {
    await testDb.insert(unitCash).values({ id: CASH, opened_at: at(0), closed_at: at(1) });
    expect(await repo.listRecentActivity(5)).toEqual([]);
  });

  it("mixes the cash's loans, payments, missed payments and movements, newest first (HOME-30..36)", async () => {
    await seed();
    await testDb.insert(sales).values({ id: "s2", customer_id: "c1", cash_id: CASH, amount: 500, total_amount: 600, created_at: at(1) });
    await addPayment("p1", 2);
    await testDb.insert(saleUnpayments).values({ id: "u1", sale_id: "s1", cash_id: CASH, created_at: at(3) });
    await testDb.insert(movementTypes).values({ id: "t1", name: "Gasolina", category: "expense" });
    await testDb.insert(unitCashMovements).values({ id: "e1", cash_id: CASH, type: "outcome", movement_type_id: "t1", amount: 30, created_at: at(4) });

    expect(await repo.listRecentActivity(5)).toEqual([
      { id: "e1", kind: "expense", customerName: null, movementTypeName: "Gasolina", amount: 30, occurredAt: at(4) },
      { id: "u1", kind: "unpayment", customerName: "Ana Pérez", movementTypeName: null, amount: 0, occurredAt: at(3) },
      { id: "p1", kind: "payment", customerName: "Ana Pérez", movementTypeName: null, amount: 100, occurredAt: at(2) },
      // The loan's total with interest, as legacy.
      { id: "s2", kind: "loan", customerName: "Ana Pérez", movementTypeName: null, amount: 600, occurredAt: at(1) },
    ]);
  });

  it("leaves out other cashes and movements that aren't income, withdrawal or expense", async () => {
    await seed();
    await addPayment("old", 5, "old-cash");
    await testDb.insert(saleUnpayments).values({ id: "u-old", sale_id: "s1", cash_id: "old-cash", created_at: at(6) });
    // The payment's own movement (category "payment") isn't a line of its own.
    await addPayment("p1", 2);

    expect((await repo.listRecentActivity(5)).map((item) => item.id)).toEqual(["p1"]);
  });

  it("takes the category from the type when the movement has none", async () => {
    await seed();
    await testDb.insert(movementTypes).values({ id: "t1", name: "Aporte", category: "income" });
    await testDb.insert(unitCashMovements).values({ id: "i1", cash_id: CASH, type: "income", category: null, movement_type_id: "t1", amount: 50, created_at: at(1) });

    expect(await repo.listRecentActivity(5)).toMatchObject([{ id: "i1", kind: "income", movementTypeName: "Aporte" }]);
  });

  it("has no customer name for a loan whose customer isn't on the device", async () => {
    await seed();
    await testDb.insert(sales).values({ id: "s2", customer_id: "missing", cash_id: CASH, total_amount: 600, created_at: at(1) });

    expect(await repo.listRecentActivity(5)).toMatchObject([{ id: "s2", customerName: null }]);
  });

  it("keeps only the newest `limit` lines", async () => {
    await seed();
    for (let minute = 1; minute <= 7; minute++) await addPayment(`p${minute}`, minute);

    expect((await repo.listRecentActivity(5)).map((item) => item.id)).toEqual(["p7", "p6", "p5", "p4", "p3"]);
  });
});
