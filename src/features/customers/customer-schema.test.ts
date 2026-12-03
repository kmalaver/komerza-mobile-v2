import dayjs from "dayjs";
import * as v from "valibot";

import { CustomerSchema, isEmptyReference, latestBirthDate, ReferenceSchema, RequiredReferenceSchema } from "./customer-schema";

const customer = {
  documentTypeId: "cc",
  documentNumber: " 1023456789 ",
  firstName: "Juan Camilo",
  lastName: "Pérez",
  alias: "Juancho",
  birthDate: null,
  email: "",
  phoneNumber: "+57 300 123 4567",
  address: "Calle 8 # 10A",
  neighborhood: "",
  comments: "",
};

const emptyReference = { name: "", phoneNumber: "", email: "", address: "", comments: "" };

function invalidFields(schema: v.GenericSchema, input: unknown) {
  const result = v.safeParse(schema, input);
  // One entry per field: an empty value can break several rules, the form shows the first.
  return result.success ? [] : [...new Set(result.issues.map((issue) => v.getDotPath(issue)))];
}

describe("CustomerSchema", () => {
  it("accepts a valid customer and trims the document", () => {
    expect(v.parse(CustomerSchema, customer).documentNumber).toBe("1023456789");
  });

  it("requires document type, document, names, alias, phone and address", () => {
    expect(
      invalidFields(CustomerSchema, {
        ...customer,
        documentTypeId: "",
        documentNumber: "",
        firstName: " ",
        lastName: "",
        alias: "",
        phoneNumber: "",
        address: "",
      }),
    ).toEqual(["documentTypeId", "documentNumber", "firstName", "lastName", "alias", "phoneNumber", "address"]);
  });

  it("checks document length, phone characters and email format", () => {
    expect(invalidFields(CustomerSchema, { ...customer, documentNumber: "12345" })).toEqual(["documentNumber"]);
    expect(invalidFields(CustomerSchema, { ...customer, phoneNumber: "300-abc" })).toEqual(["phoneNumber"]);
    expect(invalidFields(CustomerSchema, { ...customer, email: "juan@" })).toEqual(["email"]);
    expect(invalidFields(CustomerSchema, { ...customer, email: "juan@mail.com", birthDate: "1992-11-16" })).toEqual([]);
    expect(invalidFields(CustomerSchema, { ...customer, birthDate: latestBirthDate() })).toEqual([]);
    expect(invalidFields(CustomerSchema, { ...customer, birthDate: dayjs().format("YYYY-MM-DD") })).toEqual(["birthDate"]);
  });

  it("limits text length", () => {
    expect(invalidFields(CustomerSchema, { ...customer, firstName: "a".repeat(51), comments: "a".repeat(251) })).toEqual([
      "firstName",
      "comments",
    ]);
  });
});

describe("ReferenceSchema", () => {
  it("accepts no reference at all", () => {
    expect(invalidFields(ReferenceSchema, emptyReference)).toEqual([]);
    expect(isEmptyReference({ ...emptyReference, name: "  " })).toBe(true);
  });

  it("needs name and phone once anything is typed", () => {
    expect(invalidFields(ReferenceSchema, { ...emptyReference, address: "Calle 1" })).toEqual(["name", "phoneNumber"]);
    expect(invalidFields(ReferenceSchema, { ...emptyReference, name: "Ana", phoneNumber: "3001234567" })).toEqual([]);
  });

  it("checks the phone and email formats", () => {
    expect(
      invalidFields(ReferenceSchema, { ...emptyReference, name: "Ana", phoneNumber: "abc", email: "ana" }),
    ).toEqual(["phoneNumber", "email"]);
  });
});

describe("RequiredReferenceSchema", () => {
  it("always needs name and phone", () => {
    expect(invalidFields(RequiredReferenceSchema, emptyReference)).toEqual(["name", "phoneNumber"]);
    expect(invalidFields(RequiredReferenceSchema, { ...emptyReference, name: "Ana", phoneNumber: "3001234567" })).toEqual([]);
  });
});
