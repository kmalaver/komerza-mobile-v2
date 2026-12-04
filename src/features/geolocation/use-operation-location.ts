import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

import { confirm } from "@/components/ui";
import { getT } from "@/shared/i18n";

import { refreshGeoPolicy, useGeoPolicy } from "./geo-policy";
import { evaluate, modeFor, type BlockReason, type GeoOperation, type GeoRecord } from "./geo.rules";
import { LocationBlockedDialog } from "./location-blocked-dialog";
import { captureLocation, prepareLocation, requestPermissionAgain } from "./locator";

/** Time for a closing dialog to fade before the next one (or the OS prompt) shows (GEO-18). */
const MODAL_SETTLE_MS = Platform.OS === "ios" ? 450 : 80;

/**
 * Location for one kind of operation on its screen. Warms up on focus while
 * the policy asks for it; `acquire` runs right before the local write and
 * says whether to go on, with what to store (GEO-47..60). `enabled: false`
 * (e.g. an edit, which records no location) keeps it off.
 */
export function useOperationLocation(operation: GeoOperation, { enabled = true } = {}) {
  const policy = useGeoPolicy((s) => s.policy);
  const mode = enabled ? modeFor(policy, operation) : "off";
  const [acquiring, setAcquiring] = useState(false);
  const running = useRef(false);

  // Syncs with the OS location service while the screen is focused (GEO-14/15).
  // useFocusEffect needs a stable callback, or it reruns on every render.
  useFocusEffect(
    useCallback(() => {
      if (mode !== "off") void prepareLocation(explain);
    }, [mode]),
  );

  /** `kind` names what's being saved in the "location needed" dialog, when it differs from the screen's. */
  async function acquire(kind: GeoOperation = operation): Promise<{ proceed: boolean; geo: GeoRecord | null }> {
    if (mode === "off" || policy === null) return { proceed: true, geo: null };
    // GEO-48: a second tap while one runs doesn't save twice.
    if (running.current) return { proceed: false, geo: null };
    running.current = true;
    setAcquiring(true);
    try {
      // GEO-50: retries use the policy as it is then; none now means go on without.
      const check = async (): Promise<{ proceed: true; record: GeoRecord | null } | { proceed: false; reason: BlockReason }> => {
        const current = useGeoPolicy.getState().policy;
        if (current === null) return { proceed: true, record: null };
        return evaluate(await captureLocation(current), current, mode);
      };
      const first = await check();
      if (first.proceed) return { proceed: true, geo: first.record };

      let record: GeoRecord | null = null;
      let reason: BlockReason = first.reason;
      await delay(MODAL_SETTLE_MS);
      const ok = await LocationBlockedDialog.call({
        reason,
        operation: kind,
        retry: async () => {
          if (reason === "denied") await requestPermissionAgain();
          const next = await check();
          if (next.proceed) {
            record = next.record;
            return null;
          }
          reason = next.reason;
          return next.reason;
        },
      });
      return ok ? { proceed: true, geo: record } : { proceed: false, geo: null };
    } catch {
      // GEO-59
      return mode === "required" ? { proceed: false, geo: null } : { proceed: true, geo: null };
    } finally {
      running.current = false;
      setAcquiring(false);
    }
  }

  return { mode, acquire, acquiring };
}

/** The explanation before the OS prompt; "Not now" skips the prompt (GEO-16..18). */
async function explain(): Promise<boolean> {
  const text = getT().geolocation;
  const answer = await confirm({
    title: text.explainTitle,
    description: text.explainMessage,
    confirmLabel: text.continue,
    cancelLabel: text.notNow,
  });
  if (answer !== "confirm") return false;
  await delay(MODAL_SETTLE_MS);
  return true;
}

/**
 * Keeps the policy fresh: on mount and on every return to the foreground,
 * throttled (GEO-13). Mount once in the app layout.
 */
export function useGeoPolicyRefresh() {
  useEffect(() => {
    void refreshGeoPolicy();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshGeoPolicy();
    });
    return () => subscription.remove();
  }, []);
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
