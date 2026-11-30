import { useMutation, useQuery } from "@tanstack/react-query";

import { pairingService } from "./pairing.service";
import { usePairing } from "./pairing-store";

const POLL_MS = 3_000;

/** Asks the server for a pairing code. Online-only: `networkMode: "online"`. */
export function useRequestPairing() {
  return useMutation({
    mutationFn: () => pairingService.requestPairing(),
    networkMode: "online",
  });
}

/**
 * Polls whether the web app accepted `code`. Once it did, the token goes to
 * the pairing store and the root guard leaves /sync.
 */
export function usePairStatus(code: string | undefined) {
  return useQuery({
    queryKey: ["pairing", "status", code],
    queryFn: async () => {
      const status = await pairingService.getPairStatus(code!);
      // The store is the external system here; storing inside the fetch avoids
      // an effect that mirrors query data.
      if (status.isPaired && status.token) await usePairing.getState().pair(status.token);
      return status;
    },
    enabled: !!code,
    networkMode: "online",
    staleTime: 0,
    gcTime: 0,
    retry: 1,
    refetchInterval: (query) => (query.state.data?.isPaired ? false : POLL_MS),
  });
}
