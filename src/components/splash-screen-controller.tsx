import { SplashScreen } from "expo-router";
import { useEffect } from "react";

import { usePairing } from "@/features/pairing/pairing-store";

SplashScreen.preventAutoHideAsync();

/** Keeps the native splash up until the pairing token has been read from storage. */
export function SplashScreenController() {
  const hydrated = usePairing((s) => s.hydrated);

  useEffect(() => {
    if (hydrated) SplashScreen.hide();
  }, [hydrated]);

  return null;
}
