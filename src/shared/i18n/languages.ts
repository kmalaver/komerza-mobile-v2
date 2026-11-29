export const SUPPORTED_LANGUAGES = ["es", "en", "pt-BR"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** Source of every text and the fallback for unsupported phone languages. */
export const DEFAULT_LANGUAGE: Language = "es";

type LanguageMeta = {
  /** Name of the language written in that language, for the picker. */
  nativeName: string;
  /** BCP 47 locale for Intl number/date formatting. */
  intlLocale: string;
};

export const LANGUAGE_META: Record<Language, LanguageMeta> = {
  es: { nativeName: "Español", intlLocale: "es-CO" },
  en: { nativeName: "English", intlLocale: "en-US" },
  "pt-BR": { nativeName: "Português (Brasil)", intlLocale: "pt-BR" },
};

/** es-CO → es, en-GB → en, pt / pt-PT → pt-BR. Unknown → undefined. */
export function normalizeLanguage(tag: string | null | undefined): Language | undefined {
  if (!tag) return undefined;
  const lower = tag.trim().toLowerCase();
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("pt")) return "pt-BR";
  return undefined;
}
