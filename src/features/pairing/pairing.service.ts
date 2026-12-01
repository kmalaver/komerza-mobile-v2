import * as Device from "expo-device";
import { Platform } from "react-native";

import { api } from "@/shared/api/api-client";

/**
 * Online-only operations of device pairing. The device registers its code
 * (device-code.ts), the user enters it in the web app, and the device polls
 * until it's accepted. Can't be queued for later: the screen says so offline.
 */
export interface PairingService {
  /** Registers this device as pending under `code`. Idempotent per code. */
  register(code: string): Promise<void>;
  /** Whether the web app accepted `code`; when it did, the device token. */
  getPairStatus(code: string): Promise<{ isPaired: boolean; token: string | null }>;
}

type PairStatusResponse = { is_paired: boolean; token?: string };

export const pairingService: PairingService = {
  async register(code) {
    await api.post("/devices/pair-request", {
      code,
      brand: Device.brand ?? "unknown",
      model: Device.modelName ?? Device.brand ?? "unknown",
      os: `${Platform.OS} ${Device.osVersion ?? ""}`.trim(),
    });
  },
  async getPairStatus(code) {
    const res = await api.post<PairStatusResponse>("/devices/pair-status", { code });
    return { isPaired: res.is_paired, token: res.token ?? null };
  },
};
