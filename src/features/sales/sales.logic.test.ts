import {
  buildHistory,
  computeSemaphore,
  customerCode,
  customerName,
  DEFAULT_SALE_FILTERS,
  directSaleReasons,
  enabledFrequencies,
  filterCounts,
  filterSales,
  installmentValue,
  lateInstallments,
  parseFrequencies,
  pendingInstallments,
  saleStatus,
  totalWithInterest,
} from "./sales.logic";
import type { SaleListItem, SalesUnit } from "./sales.types";

const THRESHOLDS = { advanceDays: 2, nearLateDays: 1, lateDays: 3 };

describe("parseFrequencies", () => {
  it("maps the unit JSON and keeps the fixed order", () => {
    const frequencies = parseFrequencies(
      JSON.stringify({
        monthly: { enabled: true, interest_rate: 10, allow_modify_interest: false, installments_count: 3 },
        daily: { enabled: true, interest_rate: 20, allow_modify_interest: true, installments_count: 24, allow_modify_installments: true },
        weekly: { enabled: false },
      }),
    );
    expect(frequencies.daily).toEqual({
      enabled: true,
      interestRate: 20,
      allowModifyInterest: true,
      installmentsCount: 24,
      allowModifyInstallments: true,
    });
    expect(enabledFrequencies({ frequencies })).toEqual(["daily", "monthly"]);
  });

  it("treats missing or broken JSON as no frequencies", () => {
    expect(parseFrequencies(null)).toEqual({});
    expect(parseFrequencies("{oops")).toEqual({});
  });
});

describe("amounts", () => {
  it("adds interest and splits into installments", () => {
    expect(totalWithInterest(300_000, 20)).toBe(360_000);
    expect(installmentValue(360_000, 12)).toBe(30_000);
    expect(installmentValue(100, 3)).toBe(33.33);
    expect(installmentValue(100, 0)).toBe(100);
  });

  it("counts pending installments with fractions", () => {
    expect(pendingInstallments(360_000, 120_000, 12)).toBe(8);
    expect(pendingInstallments(360_000, 45_000, 12)).toBe(10.5);
    expect(pendingInstallments(360_000, 400_000, 12)).toBe(0);
    expect(pendingInstallments(0, 0, 0)).toBe(0);
  });
});

describe("saleStatus", () => {
  it.each([
    [{ finishedAt: "2026-01-01", isActive: false, paid: 100, total: 100 }, "paidOff"],
    [{ finishedAt: null, isActive: false, paid: 0, total: 100 }, "void"],
    [{ finishedAt: null, isActive: true, paid: 40, total: 100 }, "activeWithPayment"],
    [{ finishedAt: null, isActive: true, paid: 0, total: 100 }, "active"],
  ] as const)("%o → %s", (input, expected) => {
    expect(saleStatus(input)).toBe(expected);
  });
});

describe("computeSemaphore", () => {
  const daily = {
    frequency: "daily" as const,
    schedule: ["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"],
    total: 500,
    installments: 5,
    finishedOn: null,
    storedDiff: null,
    unit: THRESHOLDS,
  };

  it("is on time when paid matches what's due, with today's grace", () => {
    // Due by 03-03: 3. Paid 2 whole installments, nobody came by today: +1.
    expect(computeSemaphore({ ...daily, paid: 250, hadActivityToday: false, today: "2026-03-03" })).toEqual({
      status: "onTime",
      diff: 0,
    });
  });

  it("drops the grace once there was a payment or a missed payment today", () => {
    expect(computeSemaphore({ ...daily, paid: 200, hadActivityToday: true, today: "2026-03-03" })).toEqual({
      status: "nearLate",
      diff: -1,
    });
  });

  it("keeps counting periods past the last date", () => {
    // 5 scheduled + 4 days past the last = 9 due; nothing paid.
    expect(computeSemaphore({ ...daily, paid: 0, hadActivityToday: true, today: "2026-03-09" })).toEqual({
      status: "late",
      diff: -9,
    });
  });

  it("gives no grace before the first date", () => {
    expect(computeSemaphore({ ...daily, paid: 0, hadActivityToday: false, today: "2026-02-28" })?.diff).toBe(0);
  });

  it("marks paying ahead as advanced", () => {
    expect(computeSemaphore({ ...daily, paid: 500, hadActivityToday: true, today: "2026-03-02" })).toEqual({
      status: "advanced",
      diff: 3,
    });
  });

  it("freezes a paid-off loan at the day it finished", () => {
    expect(
      computeSemaphore({ ...daily, paid: 500, finishedOn: "2026-03-05", hadActivityToday: false, today: "2026-04-01" })
        ?.diff,
    ).toBe(0);
  });

  it("uses the stored diff of a paid-off loan", () => {
    expect(
      computeSemaphore({ ...daily, paid: 500, finishedOn: "2026-03-05", storedDiff: -4, hadActivityToday: false, today: "2026-04-01" }),
    ).toEqual({ status: "late", diff: -4 });
  });

  it("has none without dates", () => {
    expect(computeSemaphore({ ...daily, schedule: [], paid: 0, hadActivityToday: false, today: "2026-03-03" })).toBeNull();
  });

  it("weekly gets no grace and uses 7-day periods", () => {
    const weekly = { ...daily, frequency: "weekly" as const, schedule: ["2026-03-01", "2026-03-08"], installments: 2, total: 200 };
    expect(computeSemaphore({ ...weekly, paid: 0, hadActivityToday: false, today: "2026-03-22" })?.diff).toBe(-4);
  });

  it("reports late installments only when behind", () => {
    expect(lateInstallments({ status: "late", diff: -4 })).toBe(4);
    expect(lateInstallments({ status: "advanced", diff: 2 })).toBe(0);
    expect(lateInstallments(null)).toBe(0);
  });
});

describe("directSaleReasons", () => {
  const unit: Pick<SalesUnit, "loanLimit" | "frequencies"> = {
    loanLimit: 500_000,
    frequencies: {
      daily: { enabled: true, interestRate: 20, allowModifyInterest: false, installmentsCount: 24, allowModifyInstallments: false },
      weekly: { enabled: true, interestRate: 15, allowModifyInterest: true, installmentsCount: 0, allowModifyInstallments: true },
    },
  };

  it("is eligible within the unit's rules", () => {
    expect(directSaleReasons({ amount: 300_000, interestRate: 20, installments: 24, frequency: "daily" }, unit)).toEqual([]);
    expect(directSaleReasons({ amount: 300_000, interestRate: 30, installments: 7, frequency: "weekly" }, unit)).toEqual([]);
  });

  it("lists every broken rule", () => {
    expect(directSaleReasons({ amount: 600_000, interestRate: 10, installments: 20, frequency: "daily" }, unit)).toEqual([
      { code: "amountMax", max: 500_000 },
      { code: "installmentsFixed", installments: 24 },
      { code: "interestFixed", rate: 20 },
    ]);
  });

  it("stops at a disabled frequency", () => {
    expect(directSaleReasons({ amount: 0, interestRate: 0, installments: 0, frequency: "monthly" }, unit)).toEqual([
      { code: "amountPositive" },
      { code: "frequencyDisabled", frequency: "monthly" },
    ]);
  });

  it("ignores a zero loan limit but not the global maximum", () => {
    const noLimit = { ...unit, loanLimit: 0 };
    expect(
      directSaleReasons({ amount: 1_000_000_000, interestRate: 30, installments: 7, frequency: "weekly" }, noLimit),
    ).toEqual([{ code: "amountMax", max: 999_999_999 }]);
  });
});

describe("customers", () => {
  const customer = { id: "c-123456789", firstName: "Juan", lastName: "Martínez", alias: "Juancho", documentNumber: "1234", consecutive: null };

  it("names with the alias first", () => {
    expect(customerName(customer)).toBe("(Juancho) Juan Martínez");
    expect(customerName({ ...customer, alias: null })).toBe("Juan Martínez");
    expect(customerName(null)).toBe("-");
  });

  it("codes by consecutive, then document, then id", () => {
    expect(customerCode({ ...customer, consecutive: 42 })).toBe("42");
    expect(customerCode(customer)).toBe("1234");
    expect(customerCode({ ...customer, documentNumber: null })).toBe("c-123456");
  });
});

describe("filters", () => {
  const base: SaleListItem = {
    id: "",
    consecutive: null,
    customer: { id: "c", firstName: "Ana", lastName: "Pérez", alias: null, documentNumber: "111", consecutive: 7 },
    amount: 100,
    total: 120,
    paid: 0,
    installments: 4,
    interestRate: 20,
    frequency: "daily",
    status: "active",
    semaphore: null,
    createdInCash: true,
    finishedInCash: false,
    editable: true,
    createdAt: "",
    finishedAt: null,
  };
  const sales: SaleListItem[] = [
    { ...base, id: "new" },
    { ...base, id: "paying", paid: 30 },
    { ...base, id: "finished", createdInCash: false, finishedInCash: true, paid: 120, customer: { ...base.customer!, firstName: "José" } },
    { ...base, id: "both", finishedInCash: true, paid: 120 },
  ];
  const ids = (list: SaleListItem[]) => list.map((sale) => sale.id);

  it("defaults to the loans made in this cash", () => {
    expect(ids(filterSales(sales, "", DEFAULT_SALE_FILTERS))).toEqual(["new", "paying", "both"]);
  });

  it("ORs within a group and ANDs between groups", () => {
    expect(ids(filterSales(sales, "", { scopes: ["today", "finished"], payments: [] }))).toEqual([
      "new",
      "paying",
      "finished",
      "both",
    ]);
    expect(ids(filterSales(sales, "", { scopes: ["finished"], payments: ["withPayment"] }))).toEqual(["both"]);
    expect(ids(filterSales(sales, "", { scopes: [], payments: ["withoutPayment"] }))).toEqual(["new"]);
  });

  it("searches without accents, by document or consecutive", () => {
    expect(ids(filterSales(sales, " jose ", { scopes: [], payments: [] }))).toEqual(["finished"]);
    expect(ids(filterSales(sales, "111", { scopes: ["finished"], payments: [] }))).toEqual(["finished", "both"]);
    expect(ids(filterSales([{ ...base, id: "x", customer: null }], "a", { scopes: [], payments: [] }))).toEqual([]);
  });

  it("counts over the searched set, ignoring the chips", () => {
    expect(filterCounts(sales, "")).toEqual({ today: 3, finished: 2, withPayment: 2, withoutPayment: 1 });
    expect(filterCounts(sales, "josé")).toEqual({ today: 0, finished: 1, withPayment: 0, withoutPayment: 0 });
  });
});

describe("buildHistory", () => {
  it("merges payments and missed payments newest first, with what was left after each", () => {
    const history = buildHistory({
      total: 400,
      installments: 4,
      createdAt: "2026-03-01T10:00:00Z",
      initialPaid: 100,
      payments: [
        { id: "p2", amount: 150, date: "2026-03-05T10:00:00Z" },
        { id: "p1", amount: 100, date: "2026-03-03T10:00:00Z" },
      ],
      missed: [{ id: "m1", date: "2026-03-04T10:00:00Z", reason: "Cerrado", comments: null }],
    });
    expect(history.map((entry) => entry.id)).toEqual(["p2", "m1", "p1", "initial"]);
    expect(history[0]).toMatchObject({ pendingBalance: 50, pendingInstallments: 0.5 });
    expect(history[2]).toMatchObject({ pendingBalance: 200, pendingInstallments: 2 });
    expect(history[3]).toMatchObject({ initial: true, pendingBalance: 300 });
  });
});
