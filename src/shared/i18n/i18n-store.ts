import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { create } from "zustand";

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_META,
  normalizeLanguage,
  type Language,
} from "./languages";
import type { Messages } from "./locales/es";

/** What the user picked in the app: a language, or follow the phone. */
export type LanguagePreference = Language | "system";

/**
 * Device-only, not synced and not cleared on unpair.
 * TODO: move to the SQLite key-value store once it exists, so startup can read it synchronously.
 */
const STORAGE_KEY = "@app_language";

// Expo's Metro doesn't inline requires, so a top-level import would build
// every language at startup. Only the active one's module ever runs.
const LOADERS: Record<Language, () => Messages> = {
  es: () => require("./locales/es").default,
  en: () => require("./locales/en").default,
  "pt-BR": () => require("./locales/pt-BR").default,
};

/** First phone language we support, else Spanish. */
function deviceLanguage(): Language {
  for (const locale of getLocales()) {
    const language = normalizeLanguage(locale.languageTag);
    if (language) return language;
  }
  return DEFAULT_LANGUAGE;
}

type I18nState = {
  /** False until the saved preference has been read. Keeps the splash up. */
  hydrated: boolean;
  preference: LanguagePreference;
  language: Language;
  /** Messages of `language`. A new object when the language changes. */
  t: Messages;
};

// Read synchronously, so users who never pick a language get the right one
// on the first frame.
const initialLanguage = deviceLanguage();

export const useI18n = create<I18nState>()(() => ({
  hydrated: false,
  preference: "system",
  language: initialLanguage,
  t: LOADERS[initialLanguage](),
}));

function applyPreference(preference: LanguagePreference) {
  console.log("called applyPreference", preference)
  const language = preference === "system" ? deviceLanguage() : preference;
  if (language === useI18n.getState().language) {
    useI18n.setState({ preference });
  } else {
    useI18n.setState({ preference, language, t: LOADERS[language]() });
  }
}

/** Changes the app language right away and remembers it on this device. */
export async function setLanguagePreference(preference: LanguagePreference) {
  applyPreference(preference);
  if (preference === "system") await AsyncStorage.removeItem(STORAGE_KEY);
  else await AsyncStorage.setItem(STORAGE_KEY, preference);
}

/** Messages for code outside React. Read at use time, never into a module constant. */
export function getT(): Messages {
  return useI18n.getState().t;
}

/** Language the app is shown in, e.g. for `Accept-Language`. */
export function getLanguage(): Language {
  return useI18n.getState().language;
}

/** BCP 47 locale of the app language, for Intl. */
export function getIntlLocale(): string {
  return LANGUAGE_META[getLanguage()].intlLocale;
}

// Hydrate once at module scope, not in a component effect.
AsyncStorage.getItem(STORAGE_KEY)
  .then((saved) => applyPreference(normalizeLanguage(saved) ?? "system"))
  .catch((error) => console.warn("Couldn't read the language preference", error))
  .finally(() => useI18n.setState({ hydrated: true }));

