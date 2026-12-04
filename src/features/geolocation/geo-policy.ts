import { create } from "zustand";

import { usePairing } from "@/features/pairing/pairing-store";
import { api } from "@/shared/api/api-client";
import { ApiError } from "@/shared/api/api-error";
import { deviceStorage } from "@/shared/device-storage";

import { parsePolicy, type GeoPolicy } from "./geo.rules";

const POLICY_KEY = "geolocation.policy";
/** GEO-13: at most one refresh attempt per this long. */
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

type Cached = { device: string; policy: GeoPolicy | null };

/**
 * The organization's location policy, cached on the device so operations
 * never wait for the network (GEO-12). Bound to the device token: after
 * pairing with another one it reads as none until refreshed (GEO-10).
 */
export const useGeoPolicy = create<{ policy: GeoPolicy | null }>()(() => ({ policy: readCached() }));

let lastAttempt = 0;

// The token is read from secure storage after this module loads, and changes
// on re-pairing: read the cache again for it, and refresh on the next chance.
usePairing.subscribe((state, prev) => {
  if (state.token === prev.token) return;
  lastAttempt = 0;
  useGeoPolicy.setState({ policy: readCached() });
});

/**
 * Fetches the policy, at most once per 10 minutes unless `force`. A 404 means
 * the server has no such feature: off. Network and server errors keep the
 * cached one (GEO-08/09).
 */
export async function refreshGeoPolicy({ force = false } = {}): Promise<void> {
  const now = Date.now();
  if (!force && now - lastAttempt < REFRESH_INTERVAL_MS) return;
  lastAttempt = now;
  try {
    save(parsePolicy(await api.get<unknown>("/geo/mobile/policy")));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) save(null);
  }
}

function save(policy: GeoPolicy | null) {
  const cached: Cached = { device: fingerprint(), policy };
  deviceStorage.set(POLICY_KEY, JSON.stringify(cached));
  useGeoPolicy.setState({ policy });
}

function readCached(): GeoPolicy | null {
  try {
    const raw = deviceStorage.getString(POLICY_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Cached;
    return cached.device === fingerprint() ? cached.policy : null;
  } catch {
    // GEO-11: unreadable cache = off.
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
