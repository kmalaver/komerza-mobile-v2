import { useMutation } from "@tanstack/react-query";

import { pairingService } from "./pairing.service";
import { usePairing } from "./pairing-store";

/**
 * Pairs the device: an online-only call, so `networkMode: "online"` (the
 * client default is "always", for local data). On success the pairing store
 * gets the token and the root guard leaves /sync.
 */
export function useRegisterDevice() {
  return useMutation({
    mutationFn: (code: string) => pairingService.registerDevice(code),
    networkMode: "online",
    onSuccess: ({ token }) => usePairing.getState().pair(token),
  });
}
