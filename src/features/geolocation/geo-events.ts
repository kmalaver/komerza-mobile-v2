import { uuidv7 } from "uuidv7";

import type { Tx } from "@/shared/db/database";
import { geoEvents } from "@/shared/db/schema";

import type { GeoOperation, GeoRecord } from "./geo.rules";

/**
 * Writes where an operation was made, inside the operation's transaction
 * (GEO-66). Insert-only: uploaded with it, never read back. The server fills
 * org, unit, advisor and device from the token.
 */
export async function insertGeoEvent(
  tx: Tx,
  {
    geo,
    operation,
    refId,
    saleId,
    customerId,
    occurredAt,
  }: {
    geo: GeoRecord;
    operation: GeoOperation;
    refId: string;
    saleId: string | null;
    customerId: string | null;
    occurredAt: string;
  },
) {
  // GEO-68: a failed geo row never costs the operation (SQLite undoes only this statement).
  try {
    await tx.insert(geoEvents).values({
      id: uuidv7(),
      event_type: operation,
      ref_id: refId,
      sale_id: saleId,
      customer_id: customerId,
      status: geo.status,
      latitude: geo.latitude,
      longitude: geo.longitude,
      accuracy_m: geo.accuracy,
      is_mocked: geo.isMocked ? 1 : 0,
      captured_at: geo.capturedAt,
      occurred_at: occurredAt,
    });
  } catch (error) {
    console.warn("geolocation: cannot record the geo event", error);
  }
}

/** GEO-70: coordinates for the operation's own columns, only when both exist. */
export function geoCoordinates(geo: GeoRecord | null) {
  return geo && geo.latitude !== null && geo.longitude !== null ? { latitude: geo.latitude, longitude: geo.longitude } : {};
}
