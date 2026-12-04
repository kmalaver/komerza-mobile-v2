import { getIntlLocale } from "./i18n-store";
import { currencyMaxFractionDigits, currencySymbol, getMoneyCountry } from "./money";

/**
 * Intl formatters are slow to create (on Android, Hermes builds them through
 * Java) and list rows format on every render, so each locale + options combo
 * is built once. Keys include the locale, so switching language just uses
 * other entries; the cache stays at a handful of formatters.
 *
 * Never use `formatToParts`: Hermes doesn't support it on iOS.
 */
const numberFormatters = new Map<string, Intl.NumberFormat>();
const dateFormatters = new Map<string, Intl.DateTimeFormat>();

function numberFormatter(locale: string, maxDecimals: number, minDecimals = 0) {
  const key = `${locale}|${minDecimals}|${maxDecimals}`;
  let formatter = numberFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: maxDecimals,
    });
    numberFormatters.set(key, formatter);
  }
  return formatter;
}

export type DateStyle = "short" | "medium" | "long";

/** Plain number in the app language: 1.500 / 1,500. */
export function formatNumber(value: number, maxDecimals = 2): string {
  return numberFormatter(getIntlLocale(), maxDecimals).format(value);
}

/**
 * Amount in the unit's currency: "$ 18.750", "R$ 18.750,50". Whole values
 * show no decimals, others show 2, zero-decimal currencies (PYG, CLP) round.
 */
export function formatMoney(amount: number): string {
  const { currency, locale } = getMoneyCountry();
  const max = currencyMaxFractionDigits(currency);
  const min = max === 0 || amount % 1 === 0 ? 0 : max;
  const digits = numberFormatter(locale, max, min).format(Math.abs(amount));
  return `${amount < 0 ? "-" : ""}${currencySymbol(currency)} ${digits}`;
}

/** Decimal separator of the money locale, for numeric inputs ("," or "."). */
export function decimalSeparator(): string {
  // Second character of "1,1" / "1.1"; formatToParts isn't available on iOS.
  return numberFormatter(getMoneyCountry().locale, 1).format(1.1).charAt(1);
}

/** Date in the app language. `locale` overrides it (e.g. a picker's own prop). */
export function formatDate(date: Date, style: DateStyle = "medium", locale = getIntlLocale()): string {
  const key = `${locale}|${style}`;
  let formatter = dateFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, { dateStyle: style });
    dateFormatters.set(key, formatter);
  }
  return formatter.format(date);
}

/** Date and time in the app language: "5 abr 2026, 10:45". */
export function formatDateTime(date: Date, style: DateStyle = "medium", locale = getIntlLocale()): string {
  const key = `${locale}|${style}|time`;
  let formatter = dateFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, { dateStyle: style, timeStyle: "short" });
    dateFormatters.set(key, formatter);
  }
  return formatter.format(date);
}

const SIZE_UNITS = ["B", "KB", "MB", "GB"] as const;

/** Bytes as a file size in the app language: "512 B", "1,5 MB". */
export function formatFileSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < SIZE_UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${formatNumber(value, unit === 0 ? 0 : 1)} ${SIZE_UNITS[unit]}`;
}
