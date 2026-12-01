import { useQuery } from "@tanstack/react-query";

import { getDeviceCode } from "./device-code";
import { pairingService } from "./pairing.service";
import { usePairing } from "./pairing-store";

export const pairingKeys = {
  all: ["pairing"] as const,
  code: () => [...pairingKeys.all, "code"] as const,
  registration: (code: string) => [...pairingKeys.all, "registration", code] as const,
  status: (code: string) => [...pairingKeys.all, "status", code] as const,
};

/** This install's pairing code. Local (works offline); computed once and stored. */
export function useDeviceCode() {
  return useQuery({
    queryKey: pairingKeys.code(),
    queryFn: getDeviceCode,
  });
}

/**
 * Registers the code on the server as soon as there's a connection. A query
 * rather than a mutation: it's idempotent and should just happen, waiting
 * while offline (`networkMode: "online"`) and retrying on errors.
 */
export function useRegisterDevice(code: string | undefined) {
  return useQuery({
    queryKey: pairingKeys.registration(code ?? ""),
    queryFn: async () => {
      await pairingService.register(code!);
      return true;
    },
    enabled: !!code,
    networkMode: "online",
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
  });
}

/**
 * Whether the web app accepted the code. Manual only (`refetch()` from the
 * "Validar vinculación" button): the server keeps a device paired until the
 * web app unlinks it, so checking on its own would re-pair right after a
 * local unpair. On acceptance the token goes to the pairing store and the
 * root guard leaves /sync.
 */
export function usePairStatus(code: string | undefined) {
  return useQuery({
    queryKey: pairingKeys.status(code ?? ""),
    queryFn: async () => {
      const status = await pairingService.getPairStatus(code!);
      // The store is the external system here; storing inside the fetch avoids
      // an effect that mirrors query data.
      if (status.isPaired && status.token) await usePairing.getState().pair(status.token);
      return status;
    },
    enabled: false,
    networkMode: "online",
    gcTime: 0,
    retry: 1,
  });
}
