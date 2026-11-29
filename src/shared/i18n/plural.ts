import type { Language } from "./languages";

/**
 * Whether `n` takes the singular form. Hermes has no Intl.PluralRules, and
 * our three languages only need one/other, so the CLDR rules are written out
 * instead of shipping a polyfill.
 */
export function isOne(language: Language, n: number): boolean {
  // pt-BR: 0 and 1 are singular ("0 parcela"); es/en: only 1.
  if (language === "pt-BR") return Math.trunc(Math.abs(n)) <= 1;
  return n === 1;
}
