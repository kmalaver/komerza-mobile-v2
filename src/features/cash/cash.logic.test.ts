import { closeBlockers, collectionProgress, parseSaleIds, summarizeMovementTypes, sumTotals } from "./cash.logic";

const check = { expectedVisits: 0, actualVisits: 0, pendingExpenseRequests: 0, pendingLoanApplications: 0 };

describe("collectionProgress", () => {
  it("is collected over expected", () => {
    expect(collectionProgress(376, 1000)).toBeCloseTo(0.376);
  });

  it("is 0 when nothing is expected (HOME-24)", () => {
    expect(collectionProgress(500, 0)).toBe(0);
  });

  it("can go past 100 %", () => {
    expect(collectionProgress(1500, 1000)).toBe(1.5);
  });
});

describe("parseSaleIds", () => {
  it("keeps the string ids", () => {
    expect(parseSaleIds('["a", 2, "b"]')).toEqual(["a", "b"]);
  });

  it.each([null, undefined, "", "{", '{"a":1}'])("is empty for %j", (json) => {
    expect(parseSaleIds(json)).toEqual([]);
  });
});

describe("closeBlockers", () => {
  it("lets a finished cash close", () => {
    expect(closeBlockers({ ...check, expectedVisits: 3, actualVisits: 3 })).toEqual([]);
  });

  it("lists every reason, in the legacy order", () => {
    expect(
      closeBlockers({ expectedVisits: 5, actualVisits: 2, pendingExpenseRequests: 1, pendingLoanApplications: 4 }),
    ).toEqual([
      { kind: "visits", actual: 2, expected: 5 },
      { kind: "expenseRequests", count: 1 },
      { kind: "loanApplications", count: 4 },
    ]);
  });
});

describe("summarizeMovementTypes", () => {
  it("splits incomes from expenses and withdrawals, biggest first (CASH-21)", () => {
    const rows = [
      { id: "t1", category: "expense", name: "Gasolina", count: 1, amount: 50 },
      { id: "t2", category: "income", name: "Inversión", count: 1, amount: 500 },
      { id: "t3", category: "withdrawal", name: "Retiro", count: 2, amount: 100 },
      { id: "t4", category: "sale", name: "Otro", count: 1, amount: 10 },
    ];
    expect(summarizeMovementTypes(rows)).toEqual({
      incomes: [{ id: "t2", name: "Inversión", count: 1, amount: 500 }],
      outcomes: [
        { id: "t3", name: "Retiro", count: 2, amount: 100 },
        { id: "t1", name: "Gasolina", count: 1, amount: 50 },
      ],
    });
  });
});

describe("sumTotals", () => {
  it("adds counts and amounts", () => {
    expect(sumTotals([{ count: 20, amount: 2000 }, { count: 3, amount: 500 }])).toEqual({ count: 23, amount: 2500 });
  });

  it("is zero for no lines", () => {
    expect(sumTotals([])).toEqual({ count: 0, amount: 0 });
  });
});
