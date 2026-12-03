import { allowedPayment, installmentsSpanned, needsApproval, paymentFigures, quoteAmount } from "./collections.logic";

describe("payment amounts", () => {
  it("allows what is owed plus what this cash already took (COLL-25)", () => {
    expect(allowedPayment({ total: 1000, paid: 400, paidInCash: 100 })).toBe(700);
    expect(allowedPayment({ total: 1000, paid: 1200, paidInCash: 0 })).toBe(0);
  });

  it("counts the installments an amount spans (COLL-26)", () => {
    expect(installmentsSpanned(250, 100)).toBe(3);
    expect(installmentsSpanned(200, 100)).toBe(2);
    expect(installmentsSpanned(0, 100)).toBe(1);
    expect(installmentsSpanned(500, 0)).toBe(1);
  });

  it("caps a quote at the allowed amount (COLL-28)", () => {
    expect(quoteAmount(2, 100, 500)).toBe(200);
    expect(quoteAmount(9, 100, 250)).toBe(250);
  });
});

describe("paymentFigures (COLL-28..31)", () => {
  const loan = { allowed: 1000, installmentAmount: 100 };
  it("quotes installments, clamped to what is left", () => {
    expect(paymentFigures({ mode: "quote", installments: 3, otherAmount: undefined }, loan)).toEqual({ amount: 300, count: 3 });
    expect(paymentFigures({ mode: "quote", installments: 99, otherAmount: undefined }, loan)).toEqual({ amount: 1000, count: 10 });
    expect(paymentFigures({ mode: "quote", installments: 0, otherAmount: undefined }, loan)).toEqual({ amount: 100, count: 1 });
  });
  it("takes everything allowed in total mode", () => {
    expect(paymentFigures({ mode: "total", installments: 1, otherAmount: undefined }, loan)).toEqual({ amount: 1000, count: 10 });
  });
  it("uses the typed amount in other mode", () => {
    expect(paymentFigures({ mode: "other", installments: 1, otherAmount: 250 }, loan)).toEqual({ amount: 250, count: 3 });
    expect(paymentFigures({ mode: "other", installments: 1, otherAmount: undefined }, loan)).toEqual({ amount: 0, count: 1 });
  });
});

describe("needsApproval (COLL-38)", () => {
  it("never without a limit", () => expect(needsApproval(50, 0)).toBe(false));
  it("only past the limit", () => {
    expect(needsApproval(3, 3)).toBe(false);
    expect(needsApproval(4, 3)).toBe(true);
  });
});
