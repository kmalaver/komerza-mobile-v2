import { create } from "zustand";

import { tokenStorage } from "./token-storage";

/**
 * Device pairing (the "sync" step). Happens once per install and rarely
 * changes after. The token is persisted, so pairing survives restarts, and
 * kept here so the root guard and the API/sync clients can read it without
 * going back to async storage.
 */
type PairingState = {
  /** False until the token has been read from storage. Keeps the splash up. */
  hydrated: boolean;
  token: string | null;

  pair: (token: string) => Promise<void>;
  unpair: () => Promise<void>;
};

export const usePairing = create<PairingState>()((set) => ({
  hydrated: false,
  token: null,

  pair: async (token) => {
    await tokenStorage.set(token);
    set({ token });
  },
  unpair: async () => {
    // Imported on use: the DB (native) stays out of everything that only
    // reads the token, like the API client and its tests.
    const { resetLocalData } = await import("@/shared/db/database");
    // Unpaired first: the root guard leaves (paired) and SyncProvider
    // unmounts (disconnecting) before the DB is wiped. Wiping while it's
    // mounted resets its synced flag, so it would swap the screens for a
    // blank page and the download progress, then remount the unlock screen.
    await tokenStorage.clear();
    set({ token: null });
    await resetLocalData();
  },
}));

export const selectIsPaired = (s: PairingState) => s.token !== null;

// Hydrate once at module scope, not in a component effect.
tokenStorage
  .get()
  .then((token) => usePairing.setState({ token }))
  .finally(() => usePairing.setState({ hydrated: true }));
