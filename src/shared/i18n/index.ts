import { useI18n } from "./i18n-store";
import { LANGUAGE_META } from "./languages";

export {
  getIntlLocale,
  getLanguage,
  getT,
  setLanguagePreference,
  type LanguagePreference,
} from "./i18n-store";
export { LANGUAGE_META, SUPPORTED_LANGUAGES, type Language } from "./languages";
export type { Messages } from "./locales/es";

/**
 * Messages of the current language: `t.sales.form.customerName`,
 * `t.sales.installmentSummary(…)`. Re-renders only on a language change.
 */
export function useT() {
  return useI18n((s) => s.t);
}

/** BCP 47 locale of the app language, for components that pass it to native pickers. */
export function useIntlLocale() {
  return useI18n((s) => LANGUAGE_META[s.language].intlLocale);
}

export function useLanguagePreference() {
  return useI18n((s) => s.preference);
}

/** The language in use (the preference resolved; "system" becomes the phone's). */
export function useLanguage() {
  return useI18n((s) => s.language);
}
