import { getLocales } from "expo-localization";
import { create } from "zustand";

import { deviceStorage } from "@/shared/device-storage";

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_META,
  normalizeLanguage,
  type Language,
} from "./languages";
import type { Messages } from "./locales/es";

/** What the user picked in the app: a language, or follow the phone. */
export type LanguagePreference = Language | "system";

/** Key in `deviceStorage`; absent means "system". */
const STORAGE_KEY = "language";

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
  preference: LanguagePreference;
  language: Language;
  /** Messages of `language`. A new object when the language changes. */
  t: Messages;
};

// Both reads are synchronous, so the first frame is already in the right
// language and startup never waits for storage.
const savedLanguage = normalizeLanguage(deviceStorage.getString(STORAGE_KEY));
const initialLanguage = savedLanguage ?? deviceLanguage();

export const useI18n = create<I18nState>()(() => ({
  preference: savedLanguage ?? "system",
  language: initialLanguage,
  t: LOADERS[initialLanguage](),
}));

function applyPreference(preference: LanguagePreference) {
  const language = preference === "system" ? deviceLanguage() : preference;
  if (language === useI18n.getState().language) {
    useI18n.setState({ preference });
  } else {
    useI18n.setState({ preference, language, t: LOADERS[language]() });
  }
}

/** Changes the app language right away and remembers it on this device. */
export function setLanguagePreference(preference: LanguagePreference) {
  applyPreference(preference);
  if (preference === "system") deviceStorage.remove(STORAGE_KEY);
  else deviceStorage.set(STORAGE_KEY, preference);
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

