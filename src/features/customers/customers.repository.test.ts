import { eq } from "drizzle-orm";

import { LocalWriteError } from "@/shared/data/local-write-error";
import { customerReferences, customers, documentTypes, units } from "@/shared/db/schema";
import { resetTestDb, testDb } from "@/shared/testing/test-db";

import { customersRepository as repo, DOCUMENT_TAKEN } from "./customers.repository";
import type { NewCustomer, NewReference } from "./customers.types";

// A real in-memory SQLite behind the app's schema (see test-db.ts); the rest is native.
jest.mock("@/shared/db/database", () => ({ db: jest.requireActual("@/shared/testing/test-db").testDb }));
jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));

const CUSTOMER: NewCustomer = {
  documentTypeId: "cc",
  documentNumber: " 1023456 ",
  firstName: "Ana",
  lastName: "Pérez",
  alias: "Anita",
  birthDate: "1990-05-17",
  email: "",
  phoneNumber: "3001234567",
  address: "Calle 1",
  neighborhood: "",
  comments: "",
};

const REFERENCE: NewReference = { name: "Luis", phoneNumber: "3009876543", email: "", address: "", comments: "" };

beforeEach(async () => {
  resetTestDb();
  await testDb.insert(units).values({ id: "u1", country_id: 57, city_id: 11001 });
});

async function row(id: string) {
  const [found] = await testDb.select().from(customers).where(eq(customers.id, id));
  return found;
}

describe("listDocumentTypes (CUST-10)", () => {
  it("the unit's country plus those of no country, by name", async () => {
    await testDb.insert(documentTypes).values([
      { id: "pp", country_id: null, code: "PP", name: "Pasaporte" },
      { id: "cc", country_id: 57, code: "CC", name: "Cédula de ciudadanía" },
      { id: "dni", country_id: 51, code: "DNI", name: "DNI" },
      { id: "x", country_id: null, code: null, name: null },
    ]);
    const types = await repo.listDocumentTypes();
    expect(types.map((type) => type.id)).toEqual(["x", "cc", "pp"]);
    expect(types[0]).toEqual({ id: "x", code: null, name: "" });
  });

  it("without a unit country, only those of no country", async () => {
    resetTestDb();
    await testDb.insert(units).values({ id: "u1", country_id: null });
    await testDb.insert(documentTypes).values([
      { id: "pp", country_id: null, code: "PP", name: "Pasaporte" },
      { id: "cc", country_id: 57, code: "CC", name: "Cédula" },
    ]);
    expect((await repo.listDocumentTypes()).map((type) => type.id)).toEqual(["pp"]);
  });
});

describe("createCustomer", () => {
  it("writes the row with the unit's city, active, trimmed document and timestamps (CUST-30/33/35)", async () => {
    const { id } = await repo.createCustomer(CUSTOMER, null);
    const saved = await row(id);
    expect(saved).toMatchObject({
      document_number: "1023456",
      first_name: "Ana",
      birth_date: "1990-05-17",
      email: "",
      neighborhood: "",
      city_id: 11001,
      is_active: 1,
      identity_locked_fields: null,
    });
    expect(saved.created_at).toBe(saved.updated_at);
    expect(await testDb.select().from(customerReferences)).toEqual([]);
  });

  it("uses a new UUIDv7, or the id the server reserved (CUST-32)", async () => {
    const { id } = await repo.createCustomer(CUSTOMER, null);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    const reserved = await repo.createCustomer({ ...CUSTOMER, documentNumber: "999999" }, null, "reserved-id");
    expect(reserved).toEqual({ id: "reserved-id" });
    expect(await row("reserved-id")).toBeDefined();
  });

  it("saves the reference with the customer (CUST-37)", async () => {
    const { id } = await repo.createCustomer(CUSTOMER, REFERENCE);
    const [reference] = await testDb.select().from(customerReferences);
    expect(reference).toMatchObject({ customer_id: id, name: "Luis", phone_number: "3009876543", email: "" });
  });

  it("refuses an empty document (CUST-30)", async () => {
    await expect(repo.createCustomer({ ...CUSTOMER, documentNumber: "   " }, null)).rejects.toMatchObject({
      code: "customer.document_required",
    });
  });

  it("refuses a document another customer has, writing nothing (CUST-31/37)", async () => {
    await repo.createCustomer(CUSTOMER, null);
    const error = await repo.createCustomer({ ...CUSTOMER, documentNumber: "1023456" }, REFERENCE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LocalWriteError);
    expect(error).toMatchObject({ code: DOCUMENT_TAKEN });
    expect(await testDb.select().from(customers)).toHaveLength(1);
    expect(await testDb.select().from(customerReferences)).toEqual([]);
  });

  it("compares the document exactly, not normalized (CUST-31)", async () => {
    await repo.createCustomer(CUSTOMER, null);
    await expect(repo.createCustomer({ ...CUSTOMER, documentNumber: "1.023.456" }, null)).resolves.toBeDefined();
  });
});

describe("getCustomer", () => {
  it("maps the row; missing values become empty (CUST-70)", async () => {
    await testDb.insert(customers).values({ id: "c1", consecutive: 7, first_name: "Ana", created_at: "2026-01-01T00:00:00.000Z" });
    expect(await repo.getCustomer("c1")).toEqual({
      id: "c1",
      consecutive: 7,
      createdAt: "2026-01-01T00:00:00.000Z",
      documentTypeId: "",
      documentNumber: "",
      firstName: "Ana",
      lastName: "",
      alias: "",
      birthDate: null,
      email: "",
      phoneNumber: "",
      address: "",
      neighborhood: "",
      comments: "",
      lockedFields: [],
    });
  });

  it("reads the identity-locked columns as fields, ignoring unknown ones (CUST-72)", async () => {
    await testDb.insert(customers).values({ id: "c1", identity_locked_fields: "first_name, document_number,birth_date,photo" });
    expect((await repo.getCustomer("c1"))?.lockedFields).toEqual(["firstName", "documentNumber", "birthDate"]);
  });

  it("null when it doesn't exist (CUST-66)", async () => {
    expect(await repo.getCustomer("nope")).toBeNull();
  });
});

describe("updateCustomer", () => {
  it("writes the fields and updated_at; its own document doesn't count (CUST-75/76)", async () => {
    const { id } = await repo.createCustomer(CUSTOMER, null);
    await testDb.update(customers).set({ updated_at: "2000-01-01T00:00:00.000Z" }).where(eq(customers.id, id));
    await repo.updateCustomer(id, { ...CUSTOMER, alias: "Nueva", birthDate: null });
    const saved = await row(id);
    expect(saved).toMatchObject({ alias: "Nueva", birth_date: null, document_number: "1023456" });
    expect(saved.updated_at).not.toBe("2000-01-01T00:00:00.000Z");
  });

  it("refuses another customer's document and an empty one (CUST-75)", async () => {
    await repo.createCustomer(CUSTOMER, null);
    const { id } = await repo.createCustomer({ ...CUSTOMER, documentNumber: "555555" }, null);
    await expect(repo.updateCustomer(id, CUSTOMER)).rejects.toMatchObject({ code: DOCUMENT_TAKEN });
    await expect(repo.updateCustomer(id, { ...CUSTOMER, documentNumber: "" })).rejects.toMatchObject({
      code: "customer.document_required",
    });
    expect((await row(id)).document_number).toBe("555555");
  });

  it("never writes the identity-locked fields (CUST-72/76)", async () => {
    await repo.createCustomer({ ...CUSTOMER, documentNumber: "555555" }, null);
    await testDb.insert(customers).values({
      id: "c1",
      document_type_id: "cc",
      document_number: "1023456",
      first_name: "Ana",
      last_name: "Pérez",
      birth_date: "1990-05-17",
      identity_locked_fields: "first_name,last_name,document_number,document_type_id,birth_date",
    });
    await repo.updateCustomer("c1", {
      ...CUSTOMER,
      // Locked: ignored, so not even the duplicate check runs on the document.
      documentNumber: "555555",
      documentTypeId: "pp",
      firstName: "Otra",
      lastName: "Persona",
      birthDate: null,
      alias: "Nueva",
    });
    expect(await row("c1")).toMatchObject({
      document_type_id: "cc",
      document_number: "1023456",
      first_name: "Ana",
      last_name: "Pérez",
      birth_date: "1990-05-17",
      alias: "Nueva",
    });
  });
});

describe("references", () => {
  it("lists a customer's references newest first (CUST-63)", async () => {
    await testDb.insert(customerReferences).values([
      { id: "r1", customer_id: "c1", name: "Primera", created_at: "2026-01-01T00:00:00.000Z" },
      { id: "r2", customer_id: "c1", name: "Segunda", created_at: "2026-02-01T00:00:00.000Z" },
      { id: "r3", customer_id: "c2", name: "Otro cliente", created_at: "2026-03-01T00:00:00.000Z" },
    ]);
    expect((await repo.listReferences("c1")).map((reference) => reference.id)).toEqual(["r2", "r1"]);
  });

  it("adds, edits and deletes (CUST-83..85)", async () => {
    await repo.addReference("c1", REFERENCE);
    const [added] = await repo.listReferences("c1");
    expect(added).toEqual({ id: added.id, ...REFERENCE });

    await repo.updateReference(added.id, { ...REFERENCE, name: "Luis Gómez", email: "luis@example.com" });
    expect(await repo.getReference(added.id)).toMatchObject({ name: "Luis Gómez", email: "luis@example.com" });

    await repo.deleteReference(added.id);
    expect(await repo.getReference(added.id)).toBeNull();
    expect(await repo.listReferences("c1")).toEqual([]);
  });
});
