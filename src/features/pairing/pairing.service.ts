import { delay } from "@/shared/dev/delay";

/**
 * Online-only operations of device pairing. Pairing creates the device on the
 * server and returns its token, so it can't be queued for later: the screen
 * disables it while offline.
 *
 * Same shape as a repository: an interface in app terms, one implementation
 * behind it. The real one calls `api` from `@/shared/api/api-client`.
 */
export interface PairingService {
  /** Registers this device with the code shown in the web app; returns the device token. */
  registerDevice(code: string): Promise<{ token: string }>;
}

const dummyPairingService: PairingService = {
  async registerDevice(code) {
    await delay(800);
    return { token: `mock-token-${code}` };
  },
};

// TODO: real implementation, e.g.
//   registerDevice: (code) => api.post<{ token: string }>("/devices/pair", { code })
export const pairingService: PairingService = dummyPairingService;
