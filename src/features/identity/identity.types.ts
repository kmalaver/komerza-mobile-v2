/**
 * Identity verification (Didit): a per-organization gate that verifies a
 * customer with a document photo and/or a selfie. The values mirror the API
 * (`/identity-verification/mobile`, komerza-api `identityVerification`).
 */

/** Moment of the app that asks for a verification. */
export type Trigger = "customer_created" | "credit";

/**
 * Moment the gate's screens talk about. "new_customer" is the verification
 * before a customer is created (verify first): the server sees it as
 * customer_created, but without an approved verification the customer isn't created.
 */
export type Moment = Trigger | "new_customer";

export type Checks = "identity_and_liveness" | "identity_only" | "liveness_only";
export type ReauthMode = "off" | "every_credit" | "renewals_only" | "interval";
/** What to do when the verification can't conclude. */
export type Fallback = "block" | "allow_as_presale";

/** The organization's configuration, as the API sends it. */
export type Policy = {
  enabled: boolean;
  checks: Checks;
  on_customer_creation: boolean;
  on_credit_if_unverified: boolean;
  reauth_mode: ReauthMode;
  reauth_interval_days: number;
  identity_validity_days: number;
  reuse_window_minutes: number;
  on_review: Fallback;
  when_unavailable: Fallback;
  /** The provider is set up on the server. */
  configured: boolean;
};

export type Requirement = {
  kind: "none" | "full" | "reauth";
  checks?: Checks;
  reason: string;
};

export type CustomerStatus = "unverified" | "pending" | "verified" | "rejected" | "expired";

export type RequirementInfo = {
  requirement: Requirement;
  customerStatus: CustomerStatus;
  onReview: Fallback;
  whenUnavailable: Fallback;
};

export type StartedSession =
  | { required: false }
  | { required: true; verificationId: string; sessionToken: string; requirement: Requirement };

export type VerificationStatus =
  | "created"
  | "in_progress"
  | "approved"
  | "declined"
  | "in_review"
  | "abandoned"
  | "expired"
  | "error";

/** What the server says the app must do after an attempt. */
export type Outcome = "proceed" | "blocked" | "allow_as_presale" | "pending" | "retry";

export type SessionResult = {
  verificationId: string;
  status: VerificationStatus;
  outcome: Outcome;
  declineReason: string | null;
  customerStatus: CustomerStatus;
  /** Read from the document of an approved verification. */
  identity: VerifiedIdentity | null;
};

/**
 * Customer data taken from a verified document. The form doesn't ask what's
 * here; an empty field wasn't read and the form asks it.
 */
export type VerifiedIdentity = {
  firstName: string;
  lastName: string;
  documentNumber: string;
  documentTypeId: string | null;
  /** "YYYY-MM-DD" */
  birthDate: string | null;
};

export type LookupResult = {
  match: "none" | "this_unit" | "other_unit";
  /** The existing customer (this unit) or the id reserved for the new one. */
  customerId: string;
  requirement: Requirement;
  customerStatus: CustomerStatus;
  /** Verified data already known (same person in another unit, or approved before). */
  identity: VerifiedIdentity | null;
  onReview: Fallback;
  whenUnavailable: Fallback;
};

/**
 * Result of the gate, what the calling screen does next:
 * - not_required / verified: go on.
 * - allow_as_presale: go on, but only as a loan application.
 * - blocked: stop; the gate already said why.
 * - cancelled: the advisor closed the gate; nothing of the form is lost.
 */
export type GateStatus = "not_required" | "verified" | "allow_as_presale" | "blocked" | "cancelled";

/**
 * Result of verifying a new customer before creating it (verify first):
 * - not_required: the usual form (and the gate after saving).
 * - existing: already a customer of this unit.
 * - verified: create it with customerId and the identity (null: the form asks everything).
 * - unverified: create it without verification (the fallback allows it).
 * - blocked / cancelled: don't create it.
 */
export type NewCustomerResult =
  | { status: "not_required" }
  | { status: "existing"; customerId: string }
  | { status: "verified"; customerId: string; identity: VerifiedIdentity | null }
  | { status: "unverified"; customerId: string | null; asPresale: boolean }
  | { status: "blocked" }
  | { status: "cancelled" };

/** How the provider's capture screens ended. */
export type ProviderResult =
  | { type: "completed" }
  | { type: "cancelled" }
  | { type: "failed"; error: "session_expired" | "network" | "camera_denied" | "unknown" };
