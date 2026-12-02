import { AppState, type AppStateStatus } from "react-native";

import { usePairing } from "@/features/pairing/pairing-store";

import { useLock, withLockSuspended } from "./lock-store";

// The store listens to AppState at module scope; grab that listener to drive it.
const appStateListener = jest
  .mocked(AppState.addEventListener)
  .mock.calls.find(([event]) => event === "change")?.[1] as (state: AppStateStatus) => void;

let now = 1_000_000;
jest.spyOn(Date, "now").mockImplementation(() => now);

/** Background the app for `ms`, then bring it back. */
function leaveAndReturn(ms = 1000) {
  appStateListener("background");
  now += ms;
  appStateListener("active");
}

beforeEach(() => {
  useLock.getState().lock();
  useLock.getState().setPendingHref(null);
});

describe("lock store", () => {
  it("starts locked and unlocks", () => {
    expect(useLock.getState().isUnlocked).toBe(false);
    useLock.getState().unlock();
    expect(useLock.getState()).toMatchObject({ isUnlocked: true, needsReauth: false });
  });

  it("returns the pending href once", () => {
    useLock.getState().setPendingHref("/sales/new");
    expect(useLock.getState().takePendingHref()).toBe("/sales/new");
    expect(useLock.getState().takePendingHref()).toBeNull();
  });

  it("locks again whenever the pairing changes", async () => {
    useLock.getState().unlock();
    await usePairing.getState().pair("token-1");
    expect(useLock.getState().isUnlocked).toBe(false);
  });
});

describe("returning from background", () => {
  it("soft-locks an unlocked app, keeping it unlocked underneath", () => {
    useLock.getState().unlock();
    leaveAndReturn();
    expect(useLock.getState()).toMatchObject({ isUnlocked: true, needsReauth: true });
  });

  it("ignores `inactive` (Control Center, notification shade)", () => {
    useLock.getState().unlock();
    appStateListener("inactive");
    appStateListener("active");
    expect(useLock.getState().needsReauth).toBe(false);
  });

  it("doesn't soft-lock while already locked", () => {
    leaveAndReturn();
    expect(useLock.getState().needsReauth).toBe(false);
  });

  it("skips the lock for a system activity opened with withLockSuspended", async () => {
    useLock.getState().unlock();
    await withLockSuspended(async () => leaveAndReturn());
    expect(useLock.getState().needsReauth).toBe(false);

    // Only that one: the next real trip to the background locks.
    leaveAndReturn();
    expect(useLock.getState().needsReauth).toBe(true);
  });

  it("skips every trip inside one call (permission dialog, then camera)", async () => {
    useLock.getState().unlock();
    await withLockSuspended(async () => {
      leaveAndReturn();
      leaveAndReturn();
    });
    expect(useLock.getState().needsReauth).toBe(false);
  });

  it("skips the return even when it arrives after the call resolved", async () => {
    useLock.getState().unlock();
    await withLockSuspended(async () => appStateListener("background"));
    appStateListener("active");
    expect(useLock.getState().needsReauth).toBe(false);
  });

  it("doesn't swallow a later lock when the activity never left the app", async () => {
    useLock.getState().unlock();
    await withLockSuspended(async () => {});
    leaveAndReturn();
    expect(useLock.getState().needsReauth).toBe(true);
  });
});
