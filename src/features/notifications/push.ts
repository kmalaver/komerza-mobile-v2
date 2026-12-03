import { router } from "expo-router";
import type { NotificationClickEvent, NotificationWillDisplayEvent } from "react-native-onesignal";

import { appInfo } from "@/config/app-info";
import { useLock, withLockSuspended } from "@/features/lock/lock-store";
import { getDeviceCode } from "@/features/pairing/device-code";
import { selectIsPaired, usePairing } from "@/features/pairing/pairing-store";
import type { Language } from "@/shared/i18n";
import { useI18n } from "@/shared/i18n/i18n-store";

import { fromPush } from "./notifications.logic";
import { addPushedNotification } from "./notifications.queries";

type OneSignalApi = typeof import("react-native-onesignal").OneSignal;

/** NOTIF-05: OneSignal takes ISO 639-1. */
const ONESIGNAL_LANGUAGE: Record<Language, string> = { es: "es", en: "en", "pt-BR": "pt" };

const INBOX_HREF = "/notifications";

let started: Promise<OneSignalApi> | null = null;

/**
 * Starts OneSignal once. Never on the startup path: the SDK is loaded with a
 * dynamic import, and callers run this after the first screen, when idle
 * (`PushStarter`). The device is the OneSignal user, identified by its device
 * code, which is what the server targets (NOTIF-03).
 */
export function startPush(): Promise<OneSignalApi> {
  started ??= init();
  return started;
}

/**
 * NOTIF-02: asks for the OS permission (a no-op once answered), without the
 * settings fallback. The Android dialog backgrounds the app, which would lock
 * it right after answering, hence `withLockSuspended`.
 */
export async function requestPushPermission() {
  const OneSignal = await startPush();
  await withLockSuspended(() => OneSignal.Notifications.requestPermission(false));
}

async function init(): Promise<OneSignalApi> {
  const { OneSignal } = await import("react-native-onesignal");
  OneSignal.initialize(appInfo.oneSignalAppId);
  OneSignal.login(await getDeviceCode());

  OneSignal.User.setLanguage(ONESIGNAL_LANGUAGE[useI18n.getState().language]);
  useI18n.subscribe((state, prev) => {
    if (state.language !== prev.language) OneSignal.User.setLanguage(ONESIGNAL_LANGUAGE[state.language]);
  });

  // NOTIF-21..23: kept in the inbox and shown as a banner.
  OneSignal.Notifications.addEventListener("foregroundWillDisplay", (event: NotificationWillDisplayEvent) => {
    const notification = event.getNotification();
    if (selectIsPaired(usePairing.getState())) addPushedNotification(fromPush(notification), { tapped: false });
    notification.display();
  });

  // NOTIF-24/25: a tap opens the inbox, now or right after the password.
  OneSignal.Notifications.addEventListener("click", (event: NotificationClickEvent) => {
    if (!selectIsPaired(usePairing.getState())) return;
    addPushedNotification(fromPush(event.notification), { tapped: true });
    const lock = useLock.getState();
    if (lock.isUnlocked) router.navigate(INBOX_HREF);
    else lock.setPendingHref(INBOX_HREF);
  });

  return OneSignal;
}
