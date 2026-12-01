import { SplashScreen } from "expo-router";
import { useEffect } from "react";

import { selectIsPaired, usePairing } from "@/features/pairing/pairing-store";
import { useDbReady } from "@/shared/db/use-db-ready";

SplashScreen.preventAutoHideAsync();

/**
 * Keeps the native splash up until the first real screen is known: the
 * pairing token has been read, and, when paired, the local DB has opened
 * (it holds whether the first sync is done, which decides between the
 * download screen and /unlock).
 */
export function SplashScreenController() {
  const hydrated = usePairing((s) => s.hydrated);
  const isPaired = usePairing(selectIsPaired);
  const dbReady = useDbReady();
  const ready = hydrated && (!isPaired || dbReady);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  return null;
}
