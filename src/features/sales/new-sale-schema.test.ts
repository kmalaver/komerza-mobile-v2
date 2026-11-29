import dayjs from "dayjs";
import * as v from "valibot";

import { NewSaleSchema } from "./new-sale-schema";

const valid = {
  customerName: "  María López ",
  documentNumber: "1023456789",
  phone: "",
  cityId: null,
  amount: 500000,
  installments: 20,
  frequency: "daily",
  firstPaymentDate: dayjs().add(1, "day").format("YYYY-MM-DD"),
};

/** Field paths of the issues, e.g. ["amount"]. */
function invalidFields(input: unknown) {
  const result = v.safeParse(NewSaleSchema, input);
  return result.success ? [] : result.issues.map((issue) => v.getDotPath(issue));
}

describe("NewSaleSchema", () => {
  it("accepts a valid loan, trimming text and dropping an empty phone", () => {
    const result = v.parse(NewSaleSchema, valid);
    expect(result.customerName).toBe("María López");
    expect(result.phone).toBeUndefined();
  });

  it("accepts today as the first payment date", () => {
    expect(invalidFields({ ...valid, firstPaymentDate: dayjs().format("YYYY-MM-DD") })).toEqual([]);
  });

  it.each([
    ["customerName", "   "],
    ["documentNumber", "12.345.678"],
    ["phone", "123"],
    ["amount", 0],
    ["amount", 10.5],
    ["installments", 121],
    ["frequency", "yearly"],
    ["firstPaymentDate", dayjs().subtract(1, "day").format("YYYY-MM-DD")],
    ["firstPaymentDate", "not-a-date"],
  ])("rejects %s = %p", (field, value) => {
    expect(invalidFields({ ...valid, [field]: value })).toContain(field);
  });

  it("reports missing numbers (empty inputs are undefined)", () => {
    expect(invalidFields({ ...valid, amount: undefined, installments: undefined })).toEqual([
      "amount",
      "installments",
    ]);
  });
});
