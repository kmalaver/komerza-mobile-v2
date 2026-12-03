import { api } from "@/shared/api/api-client";
import { ApiError } from "@/shared/api/api-error";

import type {
  CustomerStatus,
  Fallback,
  LookupResult,
  Outcome,
  Policy,
  Requirement,
  RequirementInfo,
  SessionResult,
  StartedSession,
  Trigger,
  VerificationStatus,
  VerifiedIdentity,
} from "./identity.types";

const BASE = "/identity-verification/mobile";

export type VerificationErrorKind =
  /** No network, timeout, 5xx, provider down or not configured. */
  | "unavailable"
  /** The server doesn't have the customer yet (not uploaded); the gate treats it as unavailable. */
  | "customer_not_found"
  /** The organization turned the feature off meanwhile. */
  | "disabled"
  /** This server has no identity verification (older API). */
  | "not_supported"
  /** Anything else: the server message is shown. */
  | "other";

export class VerificationError extends Error {
  readonly kind: VerificationErrorKind;

  constructor(kind: VerificationErrorKind, message?: string) {
    super(message ?? kind);
    this.name = "VerificationError";
    this.kind = kind;
  }
}

export function errorKind(error: unknown): VerificationErrorKind {
  return error instanceof VerificationError ? error.kind : "other";
}

/** Classifies a failed request for the gate (IDV-49..53). */
export function toVerificationError(error: unknown): VerificationError {
  if (error instanceof VerificationError) return error;
  // No answer: offline, timeout, DNS.
  if (!(error instanceof ApiError)) return new VerificationError("unavailable");
  const { status, code, message } = error;
  if (code === "identity.customer_not_found") return new VerificationError("customer_not_found", message);
  if (code === "identity.disabled") return new VerificationError("disabled", message);
  if (code === "identity.provider_unavailable" || code === "identity.not_configured") {
    return new VerificationError("unavailable", message);
  }
  // Route missing: this server has no identity verification yet.
  if (status === 404 && !code.startsWith("identity.")) return new VerificationError("not_supported", message);
  if (status >= 500 || status === 408 || status === 429) return new VerificationError("unavailable", message);
  return new VerificationError("other", message);
}

type IdentityBody = {
  first_name: string | null;
  last_name: string | null;
  document_number: string | null;
  document_type_id: number | null;
  birth_date: string | null;
};

/** IDV-54: document type ids come as numbers; the app keeps them as text. */
export function toIdentity(body: IdentityBody | null | undefined): VerifiedIdentity | null {
  if (!body) return null;
  return {
    firstName: body.first_name ?? "",
    lastName: body.last_name ?? "",
    documentNumber: body.document_number ?? "",
    documentTypeId: body.document_type_id == null ? null : String(body.document_type_id),
    birthDate: body.birth_date || null,
  };
}

async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw toVerificationError(error);
  }
}

/** Online-only: identity verification endpoints of komerza-api. Errors are `VerificationError`s. */
export const identityService = {
  getPolicy: () => call(() => api.get<Policy>(`${BASE}/policy`)),

  async getRequirement(customerId: string, trigger: Trigger): Promise<RequirementInfo> {
    const body = await call(() =>
      api.post<{ requirement: Requirement; customer_status: CustomerStatus; on_review: Fallback; when_unavailable: Fallback }>(
        `${BASE}/requirement`,
        { customer_id: customerId, trigger },
      ),
    );
    return {
      requirement: body.requirement,
      customerStatus: body.customer_status,
      onReview: body.on_review,
      whenUnavailable: body.when_unavailable,
    };
  },

  async startSession(input: { customerId: string; trigger: Trigger; consentGivenAt: Date; textVersion: string; language: string }): Promise<StartedSession> {
    const body = await call(() =>
      api.post<{ required: boolean; requirement: Requirement; verification_id?: string; session_token?: string }>(
        `${BASE}/start-session`,
        {
          customer_id: input.customerId,
          trigger: input.trigger,
          consent: { accepted: true, given_at: input.consentGivenAt.toISOString(), text_version: input.textVersion },
          language: input.language,
        },
      ),
    );
    if (!body.required) return { required: false };
    // IDV-22
    if (!body.verification_id || !body.session_token) throw new VerificationError("unavailable");
    return {
      required: true,
      verificationId: body.verification_id,
      sessionToken: body.session_token,
      requirement: body.requirement,
    };
  },

  async refreshSession(verificationId: string): Promise<SessionResult> {
    const body = await call(() =>
      api.post<{
        verification_id: string;
        status: VerificationStatus;
        outcome: Outcome;
        decline_reason: string | null;
        customer_status: CustomerStatus;
        identity?: IdentityBody | null;
      }>(`${BASE}/refresh-session`, { verification_id: verificationId }),
    );
    return {
      verificationId: body.verification_id,
      status: body.status,
      outcome: body.outcome,
      declineReason: body.decline_reason ?? null,
      customerStatus: body.customer_status,
      identity: toIdentity(body.identity),
    };
  },

  /** A new customer by document, before creating it (verify first). */
  async lookupDocument(documentNumber: string): Promise<LookupResult> {
    const body = await call(() =>
      api.post<{
        match: LookupResult["match"];
        customer_id: string;
        requirement: Requirement;
        customer_status: CustomerStatus;
        identity?: IdentityBody | null;
        on_review: Fallback;
        when_unavailable: Fallback;
      }>(`${BASE}/lookup`, { document_number: documentNumber }),
    );
    return {
      match: body.match,
      customerId: body.customer_id,
      requirement: body.requirement,
      customerStatus: body.customer_status,
      identity: toIdentity(body.identity),
      onReview: body.on_review,
      whenUnavailable: body.when_unavailable,
    };
  },
};

export type IdentityService = typeof identityService;
