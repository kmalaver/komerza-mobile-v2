import type { PaymentFrequency } from "./sales.types";

/**
 * Installment dates of a loan. v2 doesn't sync `sale_installments`: the
 * server makes them with this same rule (komerza-api
 * `app/sale/app/installments.go`, `scheduleStart` + `CalculateInstallmentDates`)
 * and the app computes them from the sale row. Keep both in step.
 *
 * Dates are "YYYY-MM-DD" calendar days; arithmetic runs on UTC midnights so
 * no time zone or DST can shift a day.
 */

/** Used when the unit has no time zone or an invalid one (the server's fallback). */
export const DEFAULT_TIME_ZONE = "America/Bogota";

/** Payment day of a semi-monthly loan meaning "the 15th and the 30th" (anything > 6). */
export const SEMI_MONTHLY_DAY = 15;

/** Days per period, for counting installments past the last scheduled one. */
export const PERIOD_DAYS: Record<PaymentFrequency, number> = {
  daily: 1,
  weekly: 7,
  biweekly: 14,
  monthly: 30,
};

/** Calendar day of `date` in `timeZone` ("YYYY-MM-DD"), falling back to Bogota like the server. */
export function dateInZone(date: Date, timeZone: string | null): string {
  try {
    return formatInZone(date, timeZone?.trim() || DEFAULT_TIME_ZONE);
  } catch {
    // RangeError: unknown time zone.
    return formatInZone(date, DEFAULT_TIME_ZONE);
  }
}

function formatInZone(date: Date, timeZone: string) {
  // "12/02/2026"; formatToParts isn't available on Hermes iOS.
  const text = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [month, day, year] = text.split("/");
  return `${year}-${month}-${day}`;
}

/** `day` plus `days` calendar days. */
export function addDays(day: string, days: number): string {
  const [y, m, d] = parts(day);
  return toDay(new Date(Date.UTC(y, m - 1, d + days)));
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

/**
 * First day of the calendar: the stored `payment_start_date` as is, or the
 * day after creation in the unit's time zone (server `scheduleStart`).
 */
export function scheduleStart({
  paymentStartDate,
  createdAt,
  timeZone,
}: {
  paymentStartDate: string | null;
  createdAt: string;
  timeZone: string | null;
}): string {
  if (paymentStartDate) return paymentStartDate.slice(0, 10);
  return addDays(dateInZone(new Date(createdAt), timeZone), 1);
}

/**
 * Expected date of each installment, from the start day (server
 * `CalculateInstallmentDates`, SALE-57..62).
 * - weekly / biweekly: `paymentDay` 0–6 is a weekday (Sunday = 0); biweekly
 *   > 6 means the 15th and the 30th.
 * - monthly: `paymentDay` is a day of the month, clamped to short months.
 */
export function installmentDates({
  start,
  frequency,
  count,
  paymentDay,
}: {
  start: string;
  frequency: string;
  count: number;
  paymentDay: number | null;
}): string[] {
  if (count <= 0) return [];
  if (frequency === "biweekly" && paymentDay !== null && paymentDay > 6) return semiMonthly(start, count);

  const [year, month, day] = parts(start);
  let adjustedStart = start;
  if ((frequency === "weekly" || frequency === "biweekly") && paymentDay !== null) {
    const weekday = new Date(toUtc(start)).getUTCDay();
    let diff = paymentDay - weekday;
    // Already passed this week: next week.
    if (diff < 0) diff += 7;
    // Biweekly: never within the next 7 days.
    if (frequency === "biweekly" && diff < 7) diff += 7;
    adjustedStart = addDays(start, diff);
  }

  // Monthly with a fixed day: skip a month when that day already passed.
  const fixedMonthDay = frequency === "monthly" && paymentDay !== null && paymentDay > 0 ? paymentDay : null;
  const baseMonth = fixedMonthDay !== null && fixedMonthDay < day ? month : month - 1;

  const dates: string[] = [];
  for (let i = 0; i < count; i++) {
    switch (frequency) {
      case "weekly":
        dates.push(addDays(adjustedStart, 7 * i));
        break;
      case "biweekly":
        dates.push(addDays(adjustedStart, 14 * i));
        break;
      case "monthly":
        if (fixedMonthDay !== null) {
          const target = new Date(Date.UTC(year, baseMonth + i, 1));
          const last = lastDayOfMonth(target.getUTCFullYear(), target.getUTCMonth());
          target.setUTCDate(Math.min(fixedMonthDay, last));
          dates.push(toDay(target));
        } else {
          // Overflow rolls over like Go's AddDate (Jan 31 + 1 month = Mar 3).
          dates.push(toDay(new Date(Date.UTC(year, month - 1 + i, day))));
        }
        break;
      default:
        // daily, and unknown frequencies (SALE-62)
        dates.push(addDays(start, i));
    }
  }
  return dates;
}

/** The 15th, then the 30th (or the month's last day), alternating (SALE-60). */
function semiMonthly(start: string, count: number): string[] {
  const dates: string[] = [];
  let [year, month] = parts(start);
  let nextIs15 = parts(start)[2] <= 15;
  for (let i = 0; i < count; i++) {
    if (nextIs15) {
      dates.push(toDay(new Date(Date.UTC(year, month - 1, 15))));
      nextIs15 = false;
    } else {
      const last = lastDayOfMonth(year, month - 1);
      dates.push(toDay(new Date(Date.UTC(year, month - 1, Math.min(30, last)))));
      nextIs15 = true;
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
  }
  return dates;
}

/** `monthIndex` 0–11. */
function lastDayOfMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function parts(day: string): [number, number, number] {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  return [y, m, d];
}

function toUtc(day: string) {
  const [y, m, d] = parts(day);
  return Date.UTC(y, m - 1, d);
}

function toDay(date: Date) {
  return date.toISOString().slice(0, 10);
}
