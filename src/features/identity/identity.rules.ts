import type { IdentityField } from "@/features/customers/customers.types";

import type { Fallback, GateStatus, Policy, Trigger, VerifiedIdentity } from "./identity.types";

/**
 * Whether the organization's configuration can require a verification now.
 * When false the gate ends at once, with no network and no screens (IDV-01..03).
 * Mirrors the API: at creation only `on_customer_creation`; for a loan an
 * unverified customer, an expired identity or a reauthentication.
 */
export function mayRequire(policy: Policy | null, trigger: Trigger): boolean {
  if (!policy?.enabled) return false;
  if (trigger === "customer_created") return policy.on_customer_creation;
  return policy.on_credit_if_unverified || policy.reauth_mode !== "off" || policy.identity_validity_days > 0;
}

/**
 * Same rule as the server: letters and digits, upper case, no leading zeros
 * (IDV-06). "1.023.456-7" and "10234567" are the same document.
 */
export function normalizeDocument(value: string | null | undefined): string {
  return (value ?? "")
    .toUpperCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/^0+/, "");
}

/** Gate status when the verification can't conclude and the fallback applies (IDV-08). */
export function fallbackStatus(fallback: Fallback): GateStatus {
  return fallback === "allow_as_presale" ? "allow_as_presale" : "blocked";
}

/** Whether the calling screen can go on after the gate (IDV-07). */
export function canContinue(status: GateStatus): boolean {
  return status === "not_required" || status === "verified" || status === "allow_as_presale";
}

/** Waits between result checks after a completed capture: quick at first, ≈ 60 s in total (IDV-25). */
export const REFRESH_DELAYS_MS: readonly number[] = [1000, 1500, 2000, 3000, 4000, 5000, 5000, 8000, 10000, 10000, 10000];

/** Version of the biometric consent text; the server stores it with each attempt. Change it with the text (IDV-19). */
export const CONSENT_TEXT_VERSION = "2026-11-14";

/** Fields a verified document gives: not asked in the form (CUST-22/23). */
export function verifiedFields(identity: VerifiedIdentity | null): Set<IdentityField> {
  const fields = new Set<IdentityField>();
  if (!identity) return fields;
  if (identity.firstName) fields.add("firstName");
  if (identity.lastName) fields.add("lastName");
  if (identity.documentNumber) fields.add("documentNumber");
  if (identity.documentTypeId) fields.add("documentTypeId");
  if (identity.birthDate) fields.add("birthDate");
  return fields;
}
