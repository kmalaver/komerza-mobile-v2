import { useEffect } from "react";

import { usePairing } from "@/features/pairing/pairing-store";

import { requestPushPermission, startPush } from "./push";

/** Long enough for the first screen to draw and settle; then OneSignal starts even if JS is busy. */
const IDLE_TIMEOUT_MS = 3000;

/**
 * Starts OneSignal after startup: once the pairing token is read (the first
 * screen is known), in the next idle moment. Renders nothing.
 */
export function PushStarter() {
  const hydrated = usePairing((s) => s.hydrated);

  // OneSignal is an external system; this only schedules its start.
  useEffect(() => {
    if (!hydrated) return;
    const id = requestIdleCallback(() => void startPush(), { timeout: IDLE_TIMEOUT_MS });
    return () => cancelIdleCallback(id);
  }, [hydrated]);

  return null;
}

/** Asks for the push permission once the user is in the app (not at cold start). Renders nothing. */
export function PushPermissionRequest() {
  useEffect(() => {
    const id = requestIdleCallback(() => void requestPushPermission(), { timeout: IDLE_TIMEOUT_MS });
    return () => cancelIdleCallback(id);
  }, []);

  return null;
}
