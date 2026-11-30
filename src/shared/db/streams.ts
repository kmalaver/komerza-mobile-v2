import type { SyncStreamSubscription } from "@powersync/react-native";

import { powersync } from "./database";

/** The v2 streams (komerza-api sync-config.yaml); none is auto-subscribed. */
export const V2_STREAMS = ["v2_device", "v2_catalogs", "v2_portfolio", "v2_cash"] as const;

/**
 * Long, so the data survives restarts and app updates without a re-download,
 * while a stream dropped from this list still expires eventually.
 */
const STREAM_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Subscribes every v2 stream; returns a function that releases the handles (the TTL then starts). */
export async function subscribeStreams(): Promise<() => void> {
  const subscriptions: SyncStreamSubscription[] = await Promise.all(
    V2_STREAMS.map((name) => powersync.syncStream(name).subscribe({ ttl: STREAM_TTL_SECONDS })),
  );
  return () => subscriptions.forEach((s) => s.unsubscribe());
}
