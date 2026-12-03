import * as v from "valibot";

import { SaleSchema } from "./sale-schema";

const valid = {
  amount: 300_000,
  frequency: "weekly",
  installments: 12,
  interestRate: 20.5,
  paymentDay: 1,
  comments: "  Local de ropa ",
  photos: [{ uri: "file:///a.webp" }],
};

/** Field paths of the issues, e.g. ["amount"]. */
function invalidFields(input: unknown) {
  const result = v.safeParse(SaleSchema, input);
  return result.success ? [] : result.issues.map((issue) => v.getDotPath(issue));
}

describe("SaleSchema", () => {
  it("accepts a valid loan and trims the comments", () => {
    expect(v.parse(SaleSchema, valid).comments).toBe("Local de ropa");
  });

  it("allows no payment day and no photos", () => {
    expect(invalidFields({ ...valid, paymentDay: null, photos: [] })).toEqual([]);
  });

  it("requires amount, installments and interest", () => {
    expect(invalidFields({ ...valid, amount: undefined, installments: undefined, interestRate: undefined })).toEqual([
      "amount",
      "installments",
      "interestRate",
    ]);
  });

  it("rejects zero, decimals and out-of-range values", () => {
    expect(invalidFields({ ...valid, amount: 0 })).toEqual(["amount"]);
    expect(invalidFields({ ...valid, installments: 1.5 })).toEqual(["installments"]);
    expect(invalidFields({ ...valid, installments: 0 })).toEqual(["installments"]);
    expect(invalidFields({ ...valid, interestRate: 1001 })).toEqual(["interestRate"]);
  });

  it("leaves policy limits to the direct-loan check, so an application can still go", () => {
    expect(invalidFields({ ...valid, amount: 1_000_000_000 })).toEqual([]);
    expect(invalidFields({ ...valid, interestRate: -1 })).toEqual([]);
  });

  it("rejects an unknown frequency", () => {
    expect(invalidFields({ ...valid, frequency: "yearly" })).toEqual(["frequency"]);
  });

  it("never allows more installments than the amount (SALE-28)", () => {
    expect(invalidFields({ ...valid, amount: 10, installments: 11 })).toEqual(["installments"]);
    expect(invalidFields({ ...valid, amount: 10, installments: 10 })).toEqual([]);
  });

  it("caps photos", () => {
    expect(invalidFields({ ...valid, photos: Array.from({ length: 6 }, (_, i) => ({ uri: `file:///${i}` })) })).toEqual([
      "photos",
    ]);
  });
});
