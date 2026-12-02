/**
 * Where an operation was made, by the organization's policy
 * (`GET /geo/mobile/policy`). Decided on the device; the server never rejects
 * an operation for its location. Spec: docs/features/geolocation.md.
 */

export type GeoMode = "off" | "optional" | "required";
export type GeoOperation = "sale" | "presale" | "payment" | "unpayment";

export type GeoPolicy = {
  enabled: boolean;
  salesMode: GeoMode;
  collectionsMode: GeoMode;
  maxAccuracyM: number;
  maxFixAgeS: number;
  rejectMocked: boolean;
};

export type GeoStatus = "ok" | "low_accuracy" | "denied" | "services_off" | "unavailable" | "error";
export type BlockReason = Exclude<GeoStatus, "ok"> | "mocked";

/** A position from the OS. */
export type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  isMocked: boolean;
  /** ISO, the fix's own time (GEO-36). */
  capturedAt: string;
};

/** What a capture found: a fix, or why there's none. */
export type Capture = { status: "ok"; fix: Fix } | { status: Exclude<GeoStatus, "ok" | "low_accuracy">; fix: null };

/** What gets stored with the operation (`geo_events`). */
export type GeoRecord = {
  status: GeoStatus;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  isMocked: boolean;
  capturedAt: string | null;
};

const DEFAULT_MAX_ACCURACY_M = 100;
const DEFAULT_MAX_FIX_AGE_S = 120;

/** The API body; anything malformed reads as "no policy" (GEO-07). */
export function parsePolicy(body: unknown): GeoPolicy | null {
  if (typeof body !== "object" || body === null) return null;
  const raw = body as Record<string, unknown>;
  if (typeof raw.enabled !== "boolean") return null;
  return {
    enabled: raw.enabled,
    salesMode: toMode(raw.sales_mode),
    collectionsMode: toMode(raw.collections_mode),
    maxAccuracyM: inRange(raw.max_accuracy_m, 10, 1000) ?? DEFAULT_MAX_ACCURACY_M,
    maxFixAgeS: inRange(raw.max_fix_age_s, 0, 900) ?? DEFAULT_MAX_FIX_AGE_S,
    rejectMocked: raw.reject_mocked === true,
  };
}

/** GEO-01..04 */
export function modeFor(policy: GeoPolicy | null, operation: GeoOperation): GeoMode {
  if (!policy?.enabled) return "off";
  return operation === "sale" || operation === "presale" ? policy.salesMode : policy.collectionsMode;
}

/** GEO-27/34: a fix is reusable while not older than the policy allows. */
export function isFresh(capturedAt: string | null, maxAgeS: number, now = Date.now()): boolean {
  if (!capturedAt) return false;
  const time = Date.parse(capturedAt);
  return Number.isFinite(time) && now - time <= maxAgeS * 1000;
}

/** GEO-62: within the policy's accuracy (a fix without accuracy counts as precise for the chip). */
export function isPrecise(accuracy: number | null, policy: GeoPolicy): boolean {
  return accuracy === null || accuracy <= policy.maxAccuracyM;
}

/**
 * GEO-37..46: what to store, and whether the operation may go on.
 * Optional never blocks; required needs a fix within the accuracy (with
 * accuracy known) and, when the policy says so, not mocked.
 */
export function evaluate(
  capture: Capture,
  policy: GeoPolicy,
  mode: Exclude<GeoMode, "off">,
): { proceed: true; record: GeoRecord } | { proceed: false; reason: BlockReason } {
  const fix = capture.fix;
  if (capture.status !== "ok" || !fix || !Number.isFinite(fix.latitude) || !Number.isFinite(fix.longitude)) {
    const status = capture.status === "ok" ? "error" : capture.status;
    if (mode === "required") return { proceed: false, reason: status };
    return { proceed: true, record: emptyRecord(status) };
  }

  if (mode === "required") {
    if (fix.accuracy === null || fix.accuracy > policy.maxAccuracyM) return { proceed: false, reason: "low_accuracy" };
    if (fix.isMocked && policy.rejectMocked) return { proceed: false, reason: "mocked" };
  }
  const status = fix.accuracy !== null && fix.accuracy > policy.maxAccuracyM ? "low_accuracy" : "ok";
  return {
    proceed: true,
    record: {
      status,
      latitude: fix.latitude,
      longitude: fix.longitude,
      accuracy: fix.accuracy,
      isMocked: fix.isMocked,
      capturedAt: fix.capturedAt,
    },
  };
}

function emptyRecord(status: GeoStatus): GeoRecord {
  return { status, latitude: null, longitude: null, accuracy: null, isMocked: false, capturedAt: null };
}

function toMode(value: unknown): GeoMode {
  return value === "optional" || value === "required" ? value : "off";
}

function inRange(value: unknown, min: number, max: number): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null;
}
