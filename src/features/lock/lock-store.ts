import type { Href } from "expo-router";
import { AppState } from "react-native";
import { create } from "zustand";

import { usePairing } from "@/features/pairing/pairing-store";

/**
 * Local login. Only meaningful while paired; reset whenever pairing changes.
 *
 * - `isUnlocked` is memory only, so every cold start begins locked. Turning
 *   it off is a full lock: the route guard sends the user to /unlock and
 *   navigation is reset.
 * - `needsReauth` is the lock after returning from background. It shows
 *   LockOverlay instead of flipping the route guard, so navigation and
 *   in-progress forms are kept.
 */
type LockState = {
  isUnlocked: boolean;
  needsReauth: boolean;
  /** Where to go after unlocking, e.g. a tapped notification. */
  pendingHref: Href | null;

  unlock: () => void;
  /** Full lock: guards send the user to /unlock and navigation is reset. */
  lock: () => void;
  /** Soft lock: overlay on top of the current screen. */
  requireReauth: () => void;
  reauth: () => void;
  setPendingHref: (href: Href | null) => void;
  /** Returns the pending href and clears it. */
  takePendingHref: () => Href | null;
};

const initialState = {
  isUnlocked: false,
  needsReauth: false,
  pendingHref: null,
} satisfies Partial<LockState>;

export const useLock = create<LockState>()((set, get) => ({
  ...initialState,

  unlock: () => set({ isUnlocked: true, needsReauth: false }),
  lock: () => set({ isUnlocked: false, needsReauth: false }),
  requireReauth: () => set({ needsReauth: true }),
  reauth: () => set({ needsReauth: false }),
  setPendingHref: (pendingHref) => set({ pendingHref }),
  takePendingHref: () => {
    const href = get().pendingHref;
    set({ pendingHref: null });
    return href;
  },
}));

// A new or removed pairing always starts locked. This module is loaded by
// (paired)/_layout, so it is subscribed whenever an unpair can happen; before
// that the state is still the initial one.
usePairing.subscribe((state, prev) => {
  if (state.token !== prev.token) useLock.setState(initialState);
});

// --- Lock when the app comes back from the background ----------------------

/** How long the app may stay hidden before it locks. 0 = always lock. */
const LOCK_GRACE_MS = 0;

let hiddenAt: number | null = null;
/** Running `withLockSuspended` calls. */
let suspended = 0;
/** The app went to the background from inside `withLockSuspended`. */
let hiddenWhileSuspended = false;

// `background` only: iOS reports `inactive` for Control Center, the
// notification shade and the app switcher, which should not lock.
AppState.addEventListener("change", (state) => {
  if (state === "background") {
    hiddenAt = Date.now();
    hiddenWhileSuspended = suspended > 0;
    return;
  }
  if (state !== "active" || hiddenAt === null) return;

  const hiddenFor = Date.now() - hiddenAt;
  hiddenAt = null;
  if (hiddenWhileSuspended) return;
  // Only when unlocked: the unlock screen is already a lock.
  const lock = useLock.getState();
  if (hiddenFor > LOCK_GRACE_MS && lock.isUnlocked) {
    lock.requireReauth();
  }
});

/**
 * Runs something that opens a system activity (camera, image picker, identity
 * verification SDK, some permission dialogs). On Android those background the
 * app, and without this the user is locked out mid-flow. Every trip to the
 * background that starts while `fn` runs is skipped: the camera, for example,
 * leaves once for the permission dialog and again for the camera itself.
 */
export async function withLockSuspended<T>(fn: () => Promise<T>): Promise<T> {
  suspended++;
  try {
    return await fn();
  } finally {
    suspended--;
  }
}
