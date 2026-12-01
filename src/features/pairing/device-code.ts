import * as Application from "expo-application";
import * as Crypto from "expo-crypto";
import * as Device from "expo-device";
import { Platform } from "react-native";

import { deviceStorage } from "@/shared/device-storage";

/**
 * The code that identifies this install for pairing: the device registers
 * with it (`/devices/pair-request`), the user types it in the web app, and
 * the device polls `/devices/pair-status` with it.
 *
 * Same algorithm as v1 (`komerza-mobile` PairingContext), so on Android the
 * same phone gets the same code after the v1 → v2 update (same package id
 * and signing key, so the same Android ID) and the server finds its device.
 *
 * Stored in device storage and kept on unpair: it identifies the install,
 * not the pairing.
 */
const CODE_KEY = "device_code";
const IOS_ID_KEY = "device_unique_id";

/** Characters shown to the user; the web app matches the code by prefix (min. 6). */
export const DISPLAY_LENGTH = 8;

export async function getDeviceCode(): Promise<string> {
  const saved = deviceStorage.getString(CODE_KEY);
  if (saved && saved.length > DISPLAY_LENGTH) return saved;

  const raw = [Device.manufacturer, Device.modelId, Device.osBuildId, Device.deviceName, installId()].join("-");
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  const code = hash.slice(0, 16).toUpperCase();

  deviceStorage.set(CODE_KEY, code);
  return code;
}

/** What the screen shows: the first characters, enough for the web app's prefix match. */
export function toDisplayCode(code: string): string {
  return code.slice(0, DISPLAY_LENGTH);
}

/** Android ID (stable per device and signing key); on iOS a random id kept in storage. */
function installId(): string {
  if (Platform.OS === "android") {
    const androidId = Application.getAndroidId();
    if (androidId) return androidId;
  }
  let id = deviceStorage.getString(IOS_ID_KEY);
  if (!id) {
    id = Crypto.randomUUID();
    deviceStorage.set(IOS_ID_KEY, id);
  }
  return id;
}
