import { create } from "zustand";

/**
 * Whether the unit's cash register is open. Gates the main app.
 *
 * TODO: derive this from the synced local DB (latest unit_cash row without
 * `closed_at`) instead of holding it here. This mock only exists so the
 * routing can be exercised.
 */
type CashState = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
};

export const useCash = create<CashState>()((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
