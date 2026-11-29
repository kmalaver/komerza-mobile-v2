import { SplashScreen } from "expo-router";
import { useEffect } from "react";

import { usePairing } from "@/features/pairing/pairing-store";
import { useI18n } from "@/shared/i18n/i18n-store";

SplashScreen.preventAutoHideAsync();

/**
 * Keeps the native splash up until the pairing token and the language
 * preference have been read from storage, so no screen flashes in the wrong state.
 */
export function SplashScreenController() {
  const pairingHydrated = usePairing((s) => s.hydrated);
  const i18nHydrated = useI18n((s) => s.hydrated);
  const hydrated = pairingHydrated && i18nHydrated;

  useEffect(() => {
    if (hydrated) SplashScreen.hide();
  }, [hydrated]);

  return null;
}
