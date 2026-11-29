import { COUNTRIES } from "./countries";

/**
 * Money is shown with the convention of the unit's country (currency, symbol
 * and number locale), whatever the app language. The language keeps driving
 * texts, dates and plain numbers.
 *
 * Until the unit is known (or if it has no country) it's COP / es-CO.
 */
export type MoneyCountry = {
  iso2: string;
  currency: string;
  /** BCP 47 locale for the number part (separators, grouping). */
  locale: string;
};

export const DEFAULT_MONEY_COUNTRY: MoneyCountry = Object.freeze({
  iso2: "CO",
  currency: "COP",
  locale: "es-CO",
});

// Spanish-speaking countries use es-<ISO2>; anything else not listed keeps es-CO.
const SPANISH_COUNTRIES = new Set([
  "AR", "BO", "CL", "CO", "CR", "CU", "DO", "EC", "SV", "GT",
  "HN", "MX", "NI", "PA", "PY", "PE", "PR", "UY", "VE", "ES",
]);
const OTHER_LOCALES: Record<string, string> = { BR: "pt-BR", PT: "pt-PT", US: "en-US" };

function moneyLocaleFor(iso2: string): string {
  if (SPANISH_COUNTRIES.has(iso2)) return `es-${iso2}`;
  return OTHER_LOCALES[iso2] ?? DEFAULT_MONEY_COUNTRY.locale;
}

// Static narrow symbols: Hermes' `style: "currency"` output varies by platform.
const CURRENCY_SYMBOLS: Record<string, string> = {
  COP: "$", MXN: "$", ARS: "$", CLP: "$", USD: "$", UYU: "$",
  BOB: "Bs", BRL: "R$", PYG: "₲", PEN: "S/", EUR: "€",
};

/** Narrow symbol shown before amounts ("$" when we don't have one). */
export function currencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] ?? "$";
}

// ISO 4217 minor units: these currencies have no decimals.
const ZERO_DECIMAL_CURRENCIES = new Set(["PYG", "CLP"]);

/** Max decimals a currency can show (0 for PYG / CLP, 2 otherwise). */
export function currencyMaxFractionDigits(currency: string): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
}

let current: MoneyCountry = DEFAULT_MONEY_COUNTRY;

/** Money convention in use right now. */
export function getMoneyCountry(): MoneyCountry {
  return current;
}

/**
 * Uses the convention of `units.country_id`; unknown or missing → COP / es-CO.
 * Set it when the unit is read, before app screens render: amounts already on
 * screen don't re-render when it changes (it's fixed for a pairing).
 */
export function setMoneyCountry(countryId: number | null | undefined) {
  const country = countryId == null ? undefined : COUNTRIES[countryId];
  current = country
    ? { iso2: country.iso2, currency: country.currency, locale: moneyLocaleFor(country.iso2) }
    : DEFAULT_MONEY_COUNTRY;
}
