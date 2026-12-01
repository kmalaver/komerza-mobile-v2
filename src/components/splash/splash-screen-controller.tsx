import { SplashScreen } from "expo-router";
import * as NativeSplash from "expo-splash-screen";

import { selectIsPaired, usePairing } from "@/features/pairing/pairing-store";
import { useDbReady } from "@/shared/db/use-db-ready";

import { AnimatedSplash } from "./animated-splash";

SplashScreen.preventAutoHideAsync();
// The animated overlay replaces the native splash pixel for pixel: no fade.
NativeSplash.setOptions({ fade: false });

/**
 * Splash until the first real screen is known: the pairing token has been
 * read, and, when paired, the local DB has opened (it holds whether the first
 * sync is done, which decides between the download screen and /unlock).
 *
 * The native splash only lasts until JS draws `AnimatedSplash` on top of it;
 * the brand intro plays meanwhile and fades out when ready. Render it above
 * the navigator.
 */
export function SplashScreenController() {
  const hydrated = usePairing((s) => s.hydrated);
  const isPaired = usePairing(selectIsPaired);
  const dbReady = useDbReady();
  const ready = hydrated && (!isPaired || dbReady);

  return <AnimatedSplash ready={ready} onShown={SplashScreen.hide} />;
}
