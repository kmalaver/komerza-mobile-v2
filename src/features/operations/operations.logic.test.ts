import {
  checkExpenseLimits,
  directionFor,
  filterMovements,
  toMovementCategory,
  toReviewStatus,
  toShownCategory,
} from "./operations.logic";
import type { MovementCategory } from "./operations.types";

describe("directionFor", () => {
  it("adds incomes and subtracts expenses and withdrawals", () => {
    expect(directionFor("income")).toBe("income");
    expect(directionFor("expense")).toBe("outcome");
    expect(directionFor("withdrawal")).toBe("outcome");
  });
});

describe("toMovementCategory", () => {
  it("keeps a known category and falls back to expense", () => {
    expect(toMovementCategory("withdrawal")).toBe("withdrawal");
    expect(toMovementCategory("sale")).toBe("expense");
    expect(toMovementCategory(undefined)).toBe("expense");
  });
});

describe("toShownCategory", () => {
  it("shows other categories as a non-editable expense", () => {
    expect(toShownCategory("income")).toEqual({ category: "income", editable: true });
    expect(toShownCategory("sale")).toEqual({ category: "expense", editable: false });
    expect(toShownCategory(null)).toEqual({ category: "expense", editable: false });
  });
});

describe("toReviewStatus", () => {
  it("treats anything but approved or rejected as pending", () => {
    expect(toReviewStatus("approved")).toBe("approved");
    expect(toReviewStatus("rejected")).toBe("rejected");
    expect(toReviewStatus("in_review")).toBe("pending");
    expect(toReviewStatus(null)).toBe("pending");
  });
});

describe("checkExpenseLimits", () => {
  const usage = { amount: 80_000, count: 2 };

  it("passes under both limits", () => {
    expect(checkExpenseLimits({ usage, limits: { amount: 100_000, count: 3 }, amount: 20_000 })).toEqual({
      total: 100_000,
      amountExceeded: false,
      countReached: false,
    });
  });

  it("flags a new expense that goes over the amount", () => {
    const result = checkExpenseLimits({ usage, limits: { amount: 100_000, count: null }, amount: 20_001 });
    expect(result.amountExceeded).toBe(true);
    expect(result.total).toBe(100_001);
  });

  it("flags a new expense past the count", () => {
    expect(checkExpenseLimits({ usage, limits: { amount: null, count: 2 }, amount: 1 }).countReached).toBe(true);
  });

  it("on edit, swaps the original amount and doesn't add to the count", () => {
    const result = checkExpenseLimits({ usage, limits: { amount: 100_000, count: 2 }, amount: 50_000, original: 30_000 });
    expect(result).toEqual({ total: 100_000, amountExceeded: false, countReached: false });
  });

  it("treats a null or zero limit as none", () => {
    const result = checkExpenseLimits({ usage, limits: { amount: 0, count: 0 }, amount: 10_000_000 });
    expect(result.amountExceeded).toBe(false);
    expect(result.countReached).toBe(false);
  });
});

describe("filterMovements", () => {
  const labels: Record<MovementCategory, string> = { income: "Ingreso", withdrawal: "Retiro", expense: "Gasto" };
  const list = [
    { id: "1", category: "income" as const, movementTypeName: "Inversión", comments: "Aporte del dueño", amount: 2_000_000 },
    { id: "2", category: "expense" as const, movementTypeName: "Gasolina", comments: "Tanqueo moto", amount: 75_000 },
    { id: "3", category: "withdrawal" as const, movementTypeName: null, comments: "", amount: 345_000 },
  ];
  const ids = (search: string, category: MovementCategory | "all" = "all") =>
    filterMovements(list, { search, category, categoryLabel: (c) => labels[c] }).map((m) => m.id);

  it("returns everything with no search and all categories", () => {
    expect(ids("")).toEqual(["1", "2", "3"]);
  });

  it("filters by category tab", () => {
    expect(ids("", "expense")).toEqual(["2"]);
  });

  it("searches type, comments, amount and category label, ignoring case, accents and spaces", () => {
    expect(ids("  inversion ")).toEqual(["1"]);
    expect(ids("MOTO")).toEqual(["2"]);
    expect(ids("345")).toEqual(["3"]);
    expect(ids("retiro")).toEqual(["3"]);
  });

  it("combines the tab and the search", () => {
    expect(ids("gasolina", "income")).toEqual([]);
  });
});
