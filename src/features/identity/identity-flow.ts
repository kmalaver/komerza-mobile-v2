import { fallbackStatus, mayRequire, normalizeDocument, REFRESH_DELAYS_MS, CONSENT_TEXT_VERSION } from "./identity.rules";
import { errorKind, VerificationError, type IdentityService } from "./identity.service";
import type {
  Fallback,
  GateStatus,
  LookupResult,
  Moment,
  NewCustomerResult,
  Policy,
  ProviderResult,
  Requirement,
  RequirementInfo,
  SessionResult,
  Trigger,
} from "./identity.types";

/**
 * The gate's flow, ported from v1 (spec identity-verification.md §4):
 *
 *   policy can't require it ─► not_required (no network, no screens)
 *   offline / not configured / upload pending too long ─► "unavailable" screen
 *   requirement (server) ─ none ─► not_required
 *                        └ full / reauth ─► consent ─► session ─► capture ─► result
 *
 * Talks to the screens only through `GateUI`, and to the outside through
 * `FlowDeps`, so it's tested without React or native modules.
 */

export type Progress = "checking" | "syncing" | "starting" | "processing";

export type ResultView =
  | { kind: "verified" }
  | { kind: "declined"; reason: string | null }
  /** In manual review, or the provider is still deciding. */
  | { kind: "in_review"; fallback: Fallback }
  /** The capture ended without a result (closed, expired, error). */
  | { kind: "incomplete" }
  | { kind: "camera_denied" };

export type ResultAction = "retry" | "close";
export type UnavailableAction = "retry" | "continue" | "cancel";

/** What the gate shows; each ask resolves with the advisor's choice. */
export type GateUI = {
  /** Before the first screen; resolves when the gate can show. */
  open(): Promise<void>;
  progress(step: Progress): void;
  askConsent(view: { moment: Moment; requirement: Requirement }): Promise<boolean>;
  /** The provider's screens take over; resolves once the gate is hidden. */
  hide(): Promise<void>;
  result(view: ResultView & { moment: Moment }): Promise<ResultAction>;
  unavailable(view: { moment: Moment; fallback: Fallback; message?: string }): Promise<UnavailableAction>;
  close(): void;
};

export type FlowDeps = {
  service: Pick<IdentityService, "getRequirement" | "startSession" | "refreshSession" | "lookupDocument">;
  /** The provider's capture screens (Didit). */
  capture(sessionToken: string, language: string): Promise<ProviderResult>;
  isOnline(): Promise<boolean>;
  /** Local writes not uploaded yet. */
  pendingChanges(): Promise<number>;
  findCustomerIdByDocument(normalized: string): Promise<string | null>;
  policy(): Policy | null;
  refreshPolicy(): Promise<void>;
  language(): string;
  now(): Date;
  sleep(ms: number): Promise<void>;
};

/** IDV-14: max wait for the upload queue before asking the server, and how often it's checked. */
export const SYNC_TIMEOUT_MS = 30_000;
const SYNC_CHECK_MS = 500;

/** Makes sure an existing customer is verified, as the organization configured it (§4.1). */
export async function ensureVerified(
  deps: FlowDeps,
  ui: GateUI,
  input: { customerId: string; trigger: Trigger },
): Promise<GateStatus> {
  const policy = deps.policy();
  if (!policy || !mayRequire(policy, input.trigger)) return "not_required";

  await ui.open();
  try {
    const gate = new Gate(deps, ui, policy, input.customerId, input.trigger, input.trigger);
    return await gate.run(() => gate.attempt());
  } finally {
    ui.close();
  }
}

/**
 * Verifies a new customer before creating it (verify first, §4.2). The
 * document is looked up first, so the provider (which charges per check) is
 * used only when needed.
 */
export async function verifyNewCustomer(deps: FlowDeps, ui: GateUI, documentNumber: string): Promise<NewCustomerResult> {
  const policy = deps.policy();
  if (!policy || !mayRequire(policy, "customer_created")) return { status: "not_required" };

  const normalized = normalizeDocument(documentNumber);
  const local = normalized ? await deps.findCustomerIdByDocument(normalized) : null;
  if (local) return { status: "existing", customerId: local };

  await ui.open();
  try {
    const gate = new Gate(deps, ui, policy, "", "customer_created", "new_customer");
    let lookup: LookupResult | null = null;
    const status = await gate.run(async (): Promise<GateStatus> => {
      await gate.checkReachable();
      try {
        // IDV-48: as typed, not normalized.
        lookup = await deps.service.lookupDocument(documentNumber);
      } catch (error) {
        // IDV-47: an API without verify first creates the customer as usual.
        if (errorKind(error) === "not_supported") return "not_required";
        throw error;
      }
      if (lookup.match === "this_unit" || lookup.requirement.kind === "none") return "not_required";
      gate.customerId = lookup.customerId;
      return gate.verify({
        requirement: lookup.requirement,
        customerStatus: lookup.customerStatus,
        onReview: lookup.onReview,
        whenUnavailable: lookup.whenUnavailable,
      });
    });
    return toNewCustomerResult(status, lookup, gate.lastResult);
  } finally {
    ui.close();
  }
}

function toNewCustomerResult(status: GateStatus, lookup: LookupResult | null, last: SessionResult | null): NewCustomerResult {
  switch (status) {
    case "not_required":
      if (!lookup) return { status: "not_required" }; // turned off meanwhile, or an older API
      if (lookup.match === "this_unit") return { status: "existing", customerId: lookup.customerId }; // IDV-41
      if (lookup.identity || lookup.customerStatus === "verified") {
        return { status: "verified", customerId: lookup.customerId, identity: lookup.identity }; // IDV-42
      }
      return { status: "unverified", customerId: lookup.customerId, asPresale: false }; // IDV-43
    case "verified":
      return { status: "verified", customerId: lookup!.customerId, identity: last?.identity ?? null }; // IDV-44
    case "allow_as_presale":
      return { status: "unverified", customerId: lookup?.customerId ?? null, asPresale: true }; // IDV-45
    case "blocked":
      return { status: "blocked" };
    case "cancelled":
      return { status: "cancelled" };
  }
}

/** One run of the gate: retries, the "unavailable" fallback, consent, capture and result. */
class Gate {
  /** The server's last answer for a capture. */
  lastResult: SessionResult | null = null;

  constructor(
    private readonly deps: FlowDeps,
    private readonly ui: GateUI,
    private readonly policy: Policy,
    public customerId: string,
    /** Moment the server evaluates. */
    private readonly trigger: Trigger,
    /** Moment the screens talk about. */
    private readonly moment: Moment,
  ) {}

  /** Runs `attempt`, turning failures into the "unavailable" screen (§4.3, IDV-34..38). */
  async run(attempt: () => Promise<GateStatus>): Promise<GateStatus> {
    for (;;) {
      try {
        return await attempt();
      } catch (error) {
        const kind = errorKind(error);
        if (kind === "disabled" || kind === "not_supported") {
          void this.deps.refreshPolicy();
          return "not_required";
        }
        if (kind === "other") console.warn("identity: verification failed", error);
        const fallback = this.policy.when_unavailable;
        const action = await this.ui.unavailable({
          moment: this.moment,
          fallback,
          message: kind === "other" && error instanceof Error ? error.message : undefined,
        });
        if (action === "retry") continue;
        if (action === "continue") return fallbackStatus(fallback);
        return "cancelled";
      }
    }
  }

  /** IDV-12/13: shows "checking"; unavailable without provider or network. */
  async checkReachable(): Promise<void> {
    this.ui.progress("checking");
    if (!this.policy.configured || !(await this.deps.isOnline())) throw new VerificationError("unavailable");
  }

  /** An existing customer: after creating it, or before a loan. */
  async attempt(): Promise<GateStatus> {
    await this.checkReachable();
    // IDV-14: the server must know the customer and its loans before deciding.
    if ((await this.pending()) > 0) {
      this.ui.progress("syncing");
      if (!(await this.waitUploaded())) throw new VerificationError("unavailable");
      this.ui.progress("checking");
    }
    const info = await this.deps.service.getRequirement(this.customerId, this.trigger);
    if (info.requirement.kind === "none") return "not_required"; // IDV-16
    return this.verify(info);
  }

  /** Consent, then capture and result (IDV-18). */
  async verify(info: RequirementInfo): Promise<GateStatus> {
    if (!(await this.ui.askConsent({ moment: this.moment, requirement: info.requirement }))) return "cancelled";
    return this.capture(info, this.deps.now());
  }

  /** IDV-15: an unreadable queue counts as nothing pending. */
  private async pending(): Promise<number> {
    try {
      return await this.deps.pendingChanges();
    } catch {
      return 0;
    }
  }

  private async waitUploaded(): Promise<boolean> {
    const deadline = this.deps.now().getTime() + SYNC_TIMEOUT_MS;
    while (this.deps.now().getTime() < deadline) {
      if ((await this.pending()) === 0) return true;
      await this.deps.sleep(SYNC_CHECK_MS);
    }
    return (await this.pending()) === 0;
  }

  /** Session, capture and result; again while the advisor retries (IDV-19..33). */
  private async capture(info: RequirementInfo, consentGivenAt: Date): Promise<GateStatus> {
    const { service, language } = this.deps;
    const moment = this.moment;
    let consented = info.requirement;
    for (;;) {
      this.ui.progress("starting");
      const session = await service.startSession({
        customerId: this.customerId,
        trigger: this.trigger,
        consentGivenAt,
        textVersion: CONSENT_TEXT_VERSION,
        language: language(),
      });
      if (!session.required) return "not_required";
      if (session.requirement.kind !== consented.kind || (session.requirement.checks ?? "") !== (consented.checks ?? "")) {
        // IDV-21: the server changed what's captured; show what will really be asked before the camera.
        if (!(await this.ui.askConsent({ moment, requirement: session.requirement }))) return "cancelled";
        consented = session.requirement;
      }

      await this.ui.hide();
      const captured = await this.deps.capture(session.sessionToken, language());
      if (captured.type === "failed" && captured.error === "network") throw new VerificationError("unavailable");

      this.ui.progress("processing");
      const res = await this.waitResult(session.verificationId, captured.type === "completed");

      switch (res.outcome) {
        case "proceed":
          await this.ui.result({ kind: "verified", moment });
          return "verified";
        case "allow_as_presale":
          await this.ui.result({ kind: "in_review", fallback: "allow_as_presale", moment });
          return "allow_as_presale";
        case "blocked":
          if (res.status === "in_review") {
            await this.ui.result({ kind: "in_review", fallback: "block", moment });
            return "blocked";
          }
          if ((await this.ui.result({ kind: "declined", reason: res.declineReason, moment })) === "retry") continue;
          return "blocked";
        case "pending":
          if (captured.type === "completed") {
            // IDV-30: captured, but the provider hasn't decided yet: as in review.
            await this.ui.result({ kind: "in_review", fallback: info.onReview, moment });
            return fallbackStatus(info.onReview);
          }
          break;
        case "retry":
          break;
      }

      const view =
        captured.type === "failed" && captured.error === "camera_denied"
          ? ({ kind: "camera_denied", moment } as const)
          : ({ kind: "incomplete", moment } as const);
      if ((await this.ui.result(view)) === "retry") continue;
      return "cancelled";
    }
  }

  /** After a completed capture the decision may take a while: ask again while pending (IDV-25). */
  private async waitResult(verificationId: string, completed: boolean): Promise<SessionResult> {
    let res = await this.deps.service.refreshSession(verificationId);
    if (completed) {
      for (const delay of REFRESH_DELAYS_MS) {
        if (res.outcome !== "pending") break;
        await this.deps.sleep(delay);
        res = await this.deps.service.refreshSession(verificationId);
      }
    }
    this.lastResult = res;
    return res;
  }
}
