import { addDays, dateInZone, daysBetween, installmentDates, scheduleStart } from "./installments";

// Cases mirror komerza-api app/sale/app/installments_test.go, so both sides agree.
describe("installmentDates", () => {
  it("daily: every calendar day from the start", () => {
    expect(installmentDates({ start: "2026-03-01", frequency: "daily", count: 3, paymentDay: null })).toEqual([
      "2026-03-01",
      "2026-03-02",
      "2026-03-03",
    ]);
  });

  it("returns nothing without installments", () => {
    expect(installmentDates({ start: "2026-03-01", frequency: "daily", count: 0, paymentDay: null })).toEqual([]);
    expect(installmentDates({ start: "2026-03-01", frequency: "daily", count: -5, paymentDay: null })).toEqual([]);
  });

  it("unknown frequency falls back to daily", () => {
    expect(installmentDates({ start: "2026-03-10", frequency: "yearly", count: 2, paymentDay: null })).toEqual([
      "2026-03-10",
      "2026-03-11",
    ]);
  });

  it("weekly without payment day: every 7 days from the start", () => {
    expect(installmentDates({ start: "2026-01-05", frequency: "weekly", count: 3, paymentDay: null })).toEqual([
      "2026-01-05",
      "2026-01-12",
      "2026-01-19",
    ]);
  });

  it("weekly with payment day: next occurrence of that weekday", () => {
    // 2026-05-13 is a Wednesday; 2 = Tuesday.
    expect(installmentDates({ start: "2026-05-13", frequency: "weekly", count: 4, paymentDay: 2 })).toEqual([
      "2026-05-19",
      "2026-05-26",
      "2026-06-02",
      "2026-06-09",
    ]);
  });

  it("weekly on the start's own weekday starts that day", () => {
    // 2026-05-05 is a Tuesday.
    expect(installmentDates({ start: "2026-05-05", frequency: "weekly", count: 1, paymentDay: 2 })).toEqual([
      "2026-05-05",
    ]);
  });

  it("biweekly with weekday: never within the next 7 days, then every 14", () => {
    expect(installmentDates({ start: "2026-05-13", frequency: "biweekly", count: 3, paymentDay: 2 })).toEqual([
      "2026-05-26",
      "2026-06-09",
      "2026-06-23",
    ]);
    expect(installmentDates({ start: "2026-05-05", frequency: "biweekly", count: 3, paymentDay: 2 })).toEqual([
      "2026-05-12",
      "2026-05-26",
      "2026-06-09",
    ]);
  });

  it("semi-monthly: the 15th and the 30th, or the month's last day", () => {
    expect(installmentDates({ start: "2026-01-10", frequency: "biweekly", count: 5, paymentDay: 15 })).toEqual([
      "2026-01-15",
      "2026-01-30",
      "2026-02-15",
      "2026-02-28",
      "2026-03-15",
    ]);
    // After the 15th it starts on the 30th of the same month.
    expect(installmentDates({ start: "2026-01-20", frequency: "biweekly", count: 2, paymentDay: 15 })).toEqual([
      "2026-01-30",
      "2026-02-15",
    ]);
  });

  it("monthly without payment day keeps the start's day, rolling over like Go", () => {
    expect(installmentDates({ start: "2026-01-15", frequency: "monthly", count: 3, paymentDay: null })).toEqual([
      "2026-01-15",
      "2026-02-15",
      "2026-03-15",
    ]);
    expect(installmentDates({ start: "2026-01-31", frequency: "monthly", count: 2, paymentDay: null })).toEqual([
      "2026-01-31",
      "2026-03-03",
    ]);
  });

  it("monthly with payment day, clamped to short months", () => {
    expect(installmentDates({ start: "2026-01-01", frequency: "monthly", count: 4, paymentDay: 31 })).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
    expect(installmentDates({ start: "2024-01-01", frequency: "monthly", count: 2, paymentDay: 29 })).toEqual([
      "2024-01-29",
      "2024-02-29",
    ]);
  });

  it("monthly payment day already passed: starts next month, across the year", () => {
    expect(installmentDates({ start: "2026-12-20", frequency: "monthly", count: 2, paymentDay: 5 })).toEqual([
      "2027-01-05",
      "2027-02-05",
    ]);
  });
});

describe("scheduleStart", () => {
  it("uses the stored start date as is", () => {
    expect(scheduleStart({ paymentStartDate: "2026-05-10", createdAt: "2026-05-01T12:00:00Z", timeZone: null })).toBe(
      "2026-05-10",
    );
  });

  it("otherwise the day after creation in the unit's time zone", () => {
    // 02:00 UTC on the 2nd is still the 1st in Bogota (UTC-5).
    expect(scheduleStart({ paymentStartDate: null, createdAt: "2026-05-02T02:00:00Z", timeZone: null })).toBe(
      "2026-05-02",
    );
    expect(
      scheduleStart({ paymentStartDate: null, createdAt: "2026-05-02T02:00:00Z", timeZone: "Europe/Madrid" }),
    ).toBe("2026-05-03");
  });
});

describe("date helpers", () => {
  it("falls back to Bogota for an invalid time zone", () => {
    expect(dateInZone(new Date("2026-05-02T02:00:00Z"), "Not/AZone")).toBe("2026-05-01");
  });

  it("adds and counts calendar days across months", () => {
    expect(addDays("2026-02-27", 3)).toBe("2026-03-02");
    expect(daysBetween("2026-02-27", "2026-03-02")).toBe(3);
    expect(daysBetween("2026-03-02", "2026-02-27")).toBe(-3);
  });
});
