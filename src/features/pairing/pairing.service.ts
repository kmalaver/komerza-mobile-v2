import * as Device from "expo-device";
import { Platform } from "react-native";

import { api } from "@/shared/api/api-client";

/**
 * Online-only operations of device pairing. The device asks for a code, the
 * user enters it in the web app, and the device polls until it's accepted.
 * Can't be queued for later: the screen disables it while offline.
 */
export interface PairingService {
  /** Registers this device as pending; returns the code to type in the web app. */
  requestPairing(): Promise<{ code: string }>;
  /** Whether the web app accepted `code`; when it did, the device token. */
  getPairStatus(code: string): Promise<{ isPaired: boolean; token: string | null }>;
}

type PairStatusResponse = { is_paired: boolean; token?: string };

const apiPairingService: PairingService = {
  requestPairing: () =>
    api.post<{ code: string }>("/devices/pair-request", {
      brand: Device.brand ?? "unknown",
      os: `${Platform.OS} ${Device.osVersion ?? ""}`.trim(),
      model: Device.modelName ?? "unknown",
    }),
  async getPairStatus(code) {
    const res = await api.post<PairStatusResponse>("/devices/pair-status", { code });
    return { isPaired: res.is_paired, token: res.token ?? null };
  },
};

export const pairingService: PairingService = apiPairingService;
