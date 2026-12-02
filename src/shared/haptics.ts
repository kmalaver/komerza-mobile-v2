// The one place that may use expo-haptics (eslint enforces it), so the
// user's setting applies everywhere.
// eslint-disable-next-line no-restricted-imports
import * as Haptics from "expo-haptics";
import { create } from "zustand";

import { deviceStorage } from "@/shared/device-storage";

/** Key in `deviceStorage`; absent means on. */
const STORAGE_KEY = "haptics";

const useHapticsStore = create<{ enabled: boolean }>(() => ({
  enabled: deviceStorage.getBoolean(STORAGE_KEY) ?? true,
}));

/** Whether haptics are on, for the settings switch. */
export function useHapticsEnabled() {
  return useHapticsStore((state) => state.enabled);
}

/** Turns haptics on or off right away and remembers it on this device. */
export function setHapticsEnabled(enabled: boolean) {
  useHapticsStore.setState({ enabled });
  deviceStorage.set(STORAGE_KEY, enabled);
}

function play(feedback: () => Promise<void>) {
  if (useHapticsStore.getState().enabled) feedback();
}

/**
 * Haptic feedback that respects the user's setting (see "Haptics" in AGENTS.md):
 * `selection` when a choice changes, `success` / `warning` / `error` for how
 * an action ended.
 */
export const haptics = {
  selection: () => play(Haptics.selectionAsync),
  success: () => play(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => play(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => play(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
