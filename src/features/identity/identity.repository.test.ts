import { customers } from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";

import { identityRepository as repo } from "./identity.repository";

// A real in-memory SQLite behind the app's schema (see test-db.ts); the rest is native.
jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));

beforeEach(() => resetTestDb());

describe("findCustomerIdByDocument (IDV-40)", () => {
  it("compares the stored document normalized", async () => {
    await testDb.insert(customers).values({ id: "c1", document_number: "1.023.456-7" });
    expect(await repo.findCustomerIdByDocument("10234567")).toBe("c1");
    expect(await repo.findCustomerIdByDocument("1023456")).toBeNull();
  });

  it("the newest customer first when two match", async () => {
    await testDb.insert(customers).values([
      { id: "old", document_number: "0001023456", created_at: "2025-01-01T00:00:00.000Z" },
      { id: "new", document_number: "1023456", created_at: "2026-01-01T00:00:00.000Z" },
    ]);
    expect(await repo.findCustomerIdByDocument("1023456")).toBe("new");
  });

  it("skips customers without a document, and an empty document finds nothing", async () => {
    await testDb.insert(customers).values([{ id: "c1", document_number: null }, { id: "c2", document_number: "" }]);
    expect(await repo.findCustomerIdByDocument("")).toBeNull();
    expect(await repo.findCustomerIdByDocument("1")).toBeNull();
  });
});
