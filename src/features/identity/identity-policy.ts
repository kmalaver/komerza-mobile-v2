import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";

import { usePairing } from "@/features/pairing/pairing-store";
import { deviceStorage } from "@/shared/device-storage";

import { mayRequire } from "./identity.rules";
import { errorKind, identityService } from "./identity.service";
import type { Policy } from "./identity.types";

const POLICY_KEY = "identity.policy";
/** IDV-57: at most one refresh attempt per this long. */
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

type Cached = { device: string; policy: Policy | null };

/**
 * The organization's identity verification policy, cached on the device so
 * the gate decides "nothing to verify" offline and at once. Bound to the
 * device token: after pairing with another one it reads as none until
 * refreshed (IDV-55/56).
 */
export const useIdentityPolicy = create<{ policy: Policy | null }>()(() => ({ policy: readCached() }));

/** Whether new customers are verified before they're created (IDV-05, CUST-01). */
export function verifiesFirst(): boolean {
  return mayRequire(useIdentityPolicy.getState().policy, "customer_created");
}

let lastAttempt = 0;

// The token is read from secure storage after this module loads, and changes
// on re-pairing: read the cache again for it, and refresh on the next chance.
usePairing.subscribe((state, prev) => {
  if (state.token === prev.token) return;
  lastAttempt = 0;
  useIdentityPolicy.setState({ policy: readCached() });
});

/**
 * Fetches the policy, at most once per 10 minutes unless `force` (IDV-57/58):
 * an older API or the feature off saves none; unavailable keeps the cached one.
 */
export async function refreshIdentityPolicy({ force = false } = {}): Promise<void> {
  const now = Date.now();
  if (!force && now - lastAttempt < REFRESH_INTERVAL_MS) return;
  lastAttempt = now;
  try {
    save(await identityService.getPolicy());
  } catch (error) {
    const kind = errorKind(error);
    if (kind === "not_supported" || kind === "disabled") save(null);
    else if (kind !== "unavailable") console.warn("identity: cannot refresh the policy", error);
  }
}

/** Keeps the policy fresh: on mount and on every return to the foreground. Mount once in the app layout. */
export function useIdentityPolicyRefresh() {
  useEffect(() => {
    void refreshIdentityPolicy();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshIdentityPolicy();
    });
    return () => subscription.remove();
  }, []);
}

function save(policy: Policy | null) {
  const cached: Cached = { device: fingerprint(), policy };
  deviceStorage.set(POLICY_KEY, JSON.stringify(cached));
  useIdentityPolicy.setState({ policy });
}

function readCached(): Policy | null {
  try {
    const raw = deviceStorage.getString(POLICY_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Cached;
    return cached.device === fingerprint() ? cached.policy : null;
  } catch {
    return null;
  }
}

/** Short, non-reversible tag of the device token. */
function fingerprint(): string {
  const token = usePairing.getState().token ?? "";
  let hash = 0;
  for (let i = 0; i < token.length; i++) hash = (hash * 31 + token.charCodeAt(i)) | 0;
  return String(hash);
}
