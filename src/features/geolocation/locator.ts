import * as Location from "expo-location";
import { AppState, Linking, Platform } from "react-native";
import { create } from "zustand";

import { withLockSuspended } from "@/features/lock/lock-store";
import { deviceStorage } from "@/shared/device-storage";

import { isFresh, type Capture, type Fix, type GeoPolicy } from "./geo.rules";

/** GEO-29 */
const FIX_TIMEOUT_MS = 8000;
/** How long to wait for the app to leave after opening the settings, before assuming it won't. */
const SETTINGS_LEAVE_MS = 1500;
const EXPLAINED_KEY = "geolocation.explained";

export type LocatorState =
  | { kind: "idle" }
  | { kind: "searching" }
  | { kind: "ready"; accuracy: number | null }
  | { kind: "failed"; reason: "denied" | "services_off" | "unavailable" | "error" };

/** What the location chip shows; shared by every operation screen. */
export const useLocator = create<{ state: LocatorState }>()(() => ({ state: { kind: "idle" } }));

const setState = (state: LocatorState) => useLocator.setState({ state });

let lastFix: Fix | null = null;
let pendingFix: Promise<Fix | null> | null = null;
let preparing: Promise<void> | null = null;

/**
 * Asks before the OS prompt, once per install (GEO-16). Resolves whether the
 * user agreed; the screen shows the explanation dialog.
 */
export type Explain = () => Promise<boolean>;

/**
 * Warm-up on screen focus (GEO-15..24): permission (with the explanation
 * first), services, then a fix in the background so the capture is quick.
 * Concurrent calls share one run.
 */
export function prepareLocation(explain: Explain): Promise<void> {
  preparing ??= runPrepare(explain).finally(() => {
    preparing = null;
  });
  return preparing;
}

async function runPrepare(explain: Explain) {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (permission.status === "undetermined" && permission.canAskAgain && deviceStorage.getString(EXPLAINED_KEY) !== "1") {
      deviceStorage.set(EXPLAINED_KEY, "1");
      if (!(await explain())) {
        setState({ kind: "failed", reason: "denied" });
        return;
      }
      permission = await withLockSuspended(() => Location.requestForegroundPermissionsAsync());
    }
    if (!permission.granted) return setState({ kind: "failed", reason: "denied" });
    if (!(await Location.hasServicesEnabledAsync())) return setState({ kind: "failed", reason: "services_off" });
    void requestFix();
  } catch {
    setState({ kind: "failed", reason: "error" });
  }
}

/** One fix request at a time; a second caller joins it (GEO-21/22). */
function requestFix(): Promise<Fix | null> {
  pendingFix ??= (async () => {
    if (!lastFix) setState({ kind: "searching" });
    try {
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        mayShowUserSettingsDialog: false,
      });
      lastFix = toFix(position);
      setState({ kind: "ready", accuracy: lastFix.accuracy });
      return lastFix;
    } catch {
      if (!lastFix) setState({ kind: "failed", reason: "unavailable" });
      return null;
    } finally {
      pendingFix = null;
    }
  })();
  return pendingFix;
}

/**
 * The location for an operation being saved (GEO-25..33): a fresh warmed fix,
 * else a new one within 8 s, else a recent last-known one. Never throws.
 */
export async function captureLocation(policy: GeoPolicy): Promise<Capture> {
  try {
    await preparing;
    const permission = await Location.getForegroundPermissionsAsync();
    // The chip follows what the dialog is about to say (GEO-26).
    if (!permission.granted) {
      setState({ kind: "failed", reason: "denied" });
      return { status: "denied", fix: null };
    }
    if (!(await Location.hasServicesEnabledAsync())) {
      setState({ kind: "failed", reason: "services_off" });
      return { status: "services_off", fix: null };
    }

    if (lastFix && isFresh(lastFix.capturedAt, policy.maxFixAgeS)) return { status: "ok", fix: lastFix };
    const fix = await Promise.race([requestFix(), timeout(FIX_TIMEOUT_MS)]);
    if (fix) return { status: "ok", fix };

    if (policy.maxFixAgeS > 0) {
      const known = await Location.getLastKnownPositionAsync({ maxAge: policy.maxFixAgeS * 1000 });
      if (known) {
        const knownFix = toFix(known);
        if (isFresh(knownFix.capturedAt, policy.maxFixAgeS)) return { status: "ok", fix: knownFix };
      }
    }
    setState({ kind: "failed", reason: "unavailable" });
    return { status: "unavailable", fix: null };
  } catch {
    return { status: "error", fix: null };
  }
}

/** GEO-54: asks the OS again after a denial, when it still can. */
export async function requestPermissionAgain(): Promise<void> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      await withLockSuspended(() => Location.requestForegroundPermissionsAsync());
    }
  } catch (error) {
    // The capture that follows reports the state.
    console.warn("geolocation: cannot ask for permission", error);
  }
}

/**
 * GEO-56: location settings for "services off" on Android, otherwise the app's
 * settings. Suspends the lock until the user is back: opening the settings
 * returns at once, and the app goes to the background a moment later.
 */
export async function openLocationSettings(servicesOff: boolean): Promise<void> {
  await withLockSuspended(async () => {
    const back = backFromSettings();
    try {
      if (servicesOff && Platform.OS === "android") {
        await Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS");
      } else {
        await Linking.openSettings();
      }
    } catch {
      await Linking.openSettings().catch(() => undefined);
    }
    await back;
  });
}

/** Resolves when the app returns from the background, or after a moment if it never left (the settings didn't open). */
function backFromSettings(): Promise<void> {
  return new Promise((resolve) => {
    let left = false;
    const done = () => {
      clearTimeout(timer);
      subscription.remove();
      resolve();
    };
    const timer = setTimeout(() => {
      if (!left) done();
    }, SETTINGS_LEAVE_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") left = true;
      else if (state === "active" && left) done();
    });
  });
}

function toFix(position: Location.LocationObject): Fix {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy ?? null,
    isMocked: position.mocked === true,
    capturedAt: new Date(position.timestamp).toISOString(),
  };
}

function timeout(ms: number) {
  return new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));
}
