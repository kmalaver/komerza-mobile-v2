import { CONSENT_TEXT_VERSION, REFRESH_DELAYS_MS } from "./identity.rules";
import { VerificationError } from "./identity.service";
import type { LookupResult, Policy, ProviderResult, RequirementInfo, SessionResult } from "./identity.types";
import {
  ensureVerified,
  SYNC_TIMEOUT_MS,
  verifyNewCustomer,
  type FlowDeps,
  type GateUI,
  type ResultAction,
  type ResultView,
  type UnavailableAction,
} from "./identity-flow";

// Only the classification and the flow are tested; no requests go out.
jest.mock("@/shared/api/api-client", () => ({ api: {} }));

const POLICY: Policy = {
  enabled: true,
  checks: "identity_and_liveness",
  on_customer_creation: true,
  on_credit_if_unverified: true,
  reauth_mode: "off",
  reauth_interval_days: 180,
  identity_validity_days: 0,
  reuse_window_minutes: 60,
  on_review: "allow_as_presale",
  when_unavailable: "block",
  configured: true,
};

const REQUIRED: RequirementInfo = {
  requirement: { kind: "full", checks: "identity_and_liveness", reason: "unverified" },
  customerStatus: "unverified",
  onReview: "allow_as_presale",
  whenUnavailable: "block",
};

const IDENTITY = { firstName: "Ana", lastName: "Gómez", documentNumber: "1023456", documentTypeId: "1", birthDate: "1990-05-17" };

const LOOKUP: LookupResult = {
  match: "none",
  customerId: "reserved",
  requirement: REQUIRED.requirement,
  customerStatus: "unverified",
  identity: null,
  onReview: "allow_as_presale",
  whenUnavailable: "block",
};

const session = (over: Partial<SessionResult>): SessionResult => ({
  verificationId: "v1",
  status: "approved",
  outcome: "proceed",
  declineReason: null,
  customerStatus: "verified",
  identity: null,
  ...over,
});

/** Records what the gate shows and answers from a script. */
class FakeUI implements GateUI {
  shown: string[] = [];
  consent: boolean[] = [];
  results: ResultAction[] = [];
  unavailables: UnavailableAction[] = [];
  opened = 0;
  closed = 0;

  async open() {
    this.opened++;
  }
  progress(step: string) {
    this.shown.push(`progress:${step}`);
  }
  async askConsent(view: Parameters<GateUI["askConsent"]>[0]) {
    this.shown.push(`consent:${view.requirement.kind}`);
    return this.consent.shift() ?? true;
  }
  async hide() {
    this.shown.push("hide");
  }
  async result(view: ResultView) {
    const detail = "reason" in view && view.reason ? `:${view.reason}` : "fallback" in view ? `:${view.fallback}` : "";
    this.shown.push(`result:${view.kind}${detail}`);
    return this.results.shift() ?? "close";
  }
  async unavailable(view: { fallback: string; message?: string }) {
    this.shown.push(`unavailable:${view.fallback}${view.message ? `:${view.message}` : ""}`);
    return this.unavailables.shift() ?? "cancel";
  }
  close() {
    this.closed++;
  }
}

function setup(over: { policy?: Policy | null; provider?: ProviderResult[]; refresh?: SessionResult[]; local?: string | null } = {}) {
  const providerResults = over.provider ?? [{ type: "completed" }];
  const refreshes = over.refresh ?? [session({})];
  const policy = over.policy === undefined ? POLICY : over.policy;
  const deps = {
    service: {
      getRequirement: jest.fn(async () => REQUIRED),
      startSession: jest.fn(async () => ({
        required: true as const,
        verificationId: "v1",
        sessionToken: "tok",
        requirement: REQUIRED.requirement,
      })),
      refreshSession: jest.fn(async () => refreshes.shift() ?? session({ outcome: "pending", status: "in_progress" })),
      lookupDocument: jest.fn(async () => LOOKUP),
    },
    capture: jest.fn(async () => providerResults.shift() ?? ({ type: "cancelled" } as const)),
    isOnline: jest.fn(async (): Promise<boolean> => true),
    pendingChanges: jest.fn(async () => 0),
    findCustomerIdByDocument: jest.fn(async () => over.local ?? null),
    policy: () => policy,
    refreshPolicy: jest.fn(async () => {}),
    language: () => "es",
    now: () => new Date("2026-11-14T12:00:00Z"),
    sleep: jest.fn(async (_ms: number) => {}),
  } satisfies FlowDeps;
  return { deps, ui: new FakeUI() };
}

const credit = { customerId: "c1", trigger: "credit" as const };
const creation = { customerId: "c1", trigger: "customer_created" as const };

describe("ensureVerified: feature off", () => {
  it.each([null, { ...POLICY, enabled: false }, { ...POLICY, on_customer_creation: false }])(
    "ends at once with no network or screens (IDV-04, %#)",
    async (policy) => {
      const { deps, ui } = setup({ policy });
      await expect(ensureVerified(deps, ui, creation)).resolves.toBe("not_required");
      expect(ui.opened).toBe(0);
      expect(ui.shown).toEqual([]);
      expect(deps.isOnline).not.toHaveBeenCalled();
      expect(deps.service.getRequirement).not.toHaveBeenCalled();
    },
  );
});

describe("ensureVerified: flow", () => {
  it("nothing to verify on the server: no consent (IDV-16)", async () => {
    const { deps, ui } = setup();
    deps.service.getRequirement.mockResolvedValueOnce({ ...REQUIRED, requirement: { kind: "none", reason: "already_verified" } });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("not_required");
    expect(ui.shown).toEqual(["progress:checking"]);
    expect(ui.closed).toBe(1);
  });

  it("approved: consent, session with the consent, capture, verified (IDV-19/26)", async () => {
    const { deps, ui } = setup();
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
    expect(ui.shown).toEqual(["progress:checking", "consent:full", "progress:starting", "hide", "progress:processing", "result:verified"]);
    expect(deps.service.startSession).toHaveBeenCalledWith({
      customerId: "c1",
      trigger: "credit",
      consentGivenAt: new Date("2026-11-14T12:00:00Z"),
      textVersion: CONSENT_TEXT_VERSION,
      language: "es",
    });
    expect(deps.capture).toHaveBeenCalledWith("tok", "es");
  });

  it("same flow at creation", async () => {
    const { deps, ui } = setup();
    await expect(ensureVerified(deps, ui, creation)).resolves.toBe("verified");
    expect(deps.service.getRequirement).toHaveBeenCalledWith("c1", "customer_created");
  });

  describe("the server changes what's captured (IDV-21)", () => {
    const reauth: RequirementInfo = { ...REQUIRED, requirement: { kind: "reauth", checks: "liveness_only", reason: "every_credit" } };
    const full = { kind: "full" as const, checks: "identity_and_liveness" as const, reason: "no_reference_face" };

    it("asks consent again before the camera", async () => {
      const { deps, ui } = setup();
      deps.service.getRequirement.mockResolvedValueOnce(reauth);
      deps.service.startSession.mockResolvedValue({ required: true, verificationId: "v1", sessionToken: "tok", requirement: full });
      await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
      expect(ui.shown.slice(0, 5)).toEqual(["progress:checking", "consent:reauth", "progress:starting", "consent:full", "hide"]);
    });

    it("refused the second time: cancelled, no camera", async () => {
      const { deps, ui } = setup();
      ui.consent = [true, false];
      deps.service.getRequirement.mockResolvedValueOnce(reauth);
      deps.service.startSession.mockResolvedValue({ required: true, verificationId: "v1", sessionToken: "tok", requirement: full });
      await expect(ensureVerified(deps, ui, credit)).resolves.toBe("cancelled");
      expect(deps.capture).not.toHaveBeenCalled();
    });

    it("isn't asked again on retry", async () => {
      const { deps, ui } = setup({
        refresh: [session({ status: "declined", outcome: "blocked", declineReason: "face_mismatch" }), session({})],
        provider: [{ type: "completed" }, { type: "completed" }],
      });
      ui.results = ["retry"];
      deps.service.getRequirement.mockResolvedValueOnce(reauth);
      deps.service.startSession.mockResolvedValue({ required: true, verificationId: "v1", sessionToken: "tok", requirement: full });
      await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
      expect(ui.shown.filter((s) => s.startsWith("consent"))).toHaveLength(2);
    });
  });

  it("consent refused: cancelled, no session (IDV-18)", async () => {
    const { deps, ui } = setup();
    ui.consent = [false];
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("cancelled");
    expect(deps.service.startSession).not.toHaveBeenCalled();
  });

  it("waits for the upload queue before asking the server (IDV-14)", async () => {
    const { deps, ui } = setup();
    deps.pendingChanges.mockResolvedValueOnce(2).mockResolvedValueOnce(1).mockResolvedValue(0);
    await ensureVerified(deps, ui, credit);
    expect(ui.shown.slice(0, 3)).toEqual(["progress:checking", "progress:syncing", "progress:checking"]);
    expect(deps.sleep).toHaveBeenCalledWith(500);
  });

  it("an unreadable queue counts as nothing pending (IDV-15)", async () => {
    const { deps, ui } = setup();
    deps.pendingChanges.mockRejectedValue(new Error("db"));
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
    expect(ui.shown).not.toContain("progress:syncing");
  });

  it("polls while pending after a completed capture (IDV-25)", async () => {
    const pending = session({ status: "in_progress", outcome: "pending" });
    const { deps, ui } = setup({ refresh: [pending, pending, session({})] });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
    expect(deps.service.refreshSession).toHaveBeenCalledTimes(3);
    expect(deps.sleep).toHaveBeenNthCalledWith(1, REFRESH_DELAYS_MS[0]);
  });

  it("still undecided after every poll: in review with on_review (IDV-30)", async () => {
    const { deps, ui } = setup({ refresh: [] });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("allow_as_presale");
    expect(deps.service.refreshSession).toHaveBeenCalledTimes(REFRESH_DELAYS_MS.length + 1);
    expect(ui.shown).toContain("result:in_review:allow_as_presale");
  });

  it("declined: shows the reason; retry starts a new session (IDV-29)", async () => {
    const declined = session({ status: "declined", outcome: "blocked", declineReason: "face_mismatch" });
    const { deps, ui } = setup({ provider: [{ type: "completed" }, { type: "completed" }], refresh: [declined, session({})] });
    ui.results = ["retry"];
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
    expect(ui.shown).toContain("result:declined:face_mismatch");
    expect(deps.service.startSession).toHaveBeenCalledTimes(2);
  });

  it("declined and closed: blocked", async () => {
    const { deps, ui } = setup({ refresh: [session({ status: "declined", outcome: "blocked", declineReason: "document_mismatch" })] });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("blocked");
  });

  it("in review with fallback block: blocked (IDV-28)", async () => {
    const { deps, ui } = setup({ refresh: [session({ status: "in_review", outcome: "blocked" })] });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("blocked");
    expect(ui.shown).toContain("result:in_review:block");
  });

  it("in review with allow_as_presale (IDV-27)", async () => {
    const { deps, ui } = setup({ refresh: [session({ status: "in_review", outcome: "allow_as_presale" })] });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("allow_as_presale");
  });

  it("closed capture: asks once, then incomplete (IDV-31)", async () => {
    const { deps, ui } = setup({ provider: [{ type: "cancelled" }], refresh: [session({ status: "in_progress", outcome: "pending" })] });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("cancelled");
    expect(deps.service.refreshSession).toHaveBeenCalledTimes(1);
    expect(ui.shown).toContain("result:incomplete");
  });

  it("closed capture already decided: uses the decision", async () => {
    const { deps, ui } = setup({ provider: [{ type: "cancelled" }], refresh: [session({})] });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
  });

  it("camera denied: its own screen (IDV-32)", async () => {
    const { deps, ui } = setup({
      provider: [{ type: "failed", error: "camera_denied" }],
      refresh: [session({ status: "in_progress", outcome: "pending" })],
    });
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("cancelled");
    expect(ui.shown).toContain("result:camera_denied");
  });

  it("session no longer required: goes on, no camera (IDV-20)", async () => {
    const { deps, ui } = setup();
    deps.service.startSession.mockResolvedValueOnce({ required: false } as never);
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("not_required");
    expect(deps.capture).not.toHaveBeenCalled();
  });
});

describe("ensureVerified: unavailable", () => {
  it("offline with fallback block: cancel → cancelled (IDV-13/35)", async () => {
    const { deps, ui } = setup();
    deps.isOnline.mockResolvedValue(false);
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("cancelled");
    expect(ui.shown).toEqual(["progress:checking", "unavailable:block"]);
  });

  it("offline with allow_as_presale: continue → allow_as_presale", async () => {
    const { deps, ui } = setup({ policy: { ...POLICY, when_unavailable: "allow_as_presale" } });
    deps.isOnline.mockResolvedValue(false);
    ui.unavailables = ["continue"];
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("allow_as_presale");
  });

  it("retry runs the attempt again (IDV-34)", async () => {
    const { deps, ui } = setup();
    deps.isOnline.mockResolvedValueOnce(false).mockResolvedValue(true);
    ui.unavailables = ["retry"];
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("verified");
  });

  it("provider not configured: unavailable before any call (IDV-12)", async () => {
    const { deps, ui } = setup({ policy: { ...POLICY, configured: false } });
    await ensureVerified(deps, ui, credit);
    expect(deps.service.getRequirement).not.toHaveBeenCalled();
    expect(ui.shown).toContain("unavailable:block");
  });

  it("upload not finished in time: unavailable (IDV-14)", async () => {
    const { deps, ui } = setup();
    deps.pendingChanges.mockResolvedValue(1);
    const start = Date.now();
    let fake = start;
    deps.now = () => new Date(fake);
    deps.sleep.mockImplementation(async (ms: number) => {
      fake += ms;
    });
    await ensureVerified(deps, ui, credit);
    expect(fake - start).toBeGreaterThanOrEqual(SYNC_TIMEOUT_MS);
    expect(deps.service.getRequirement).not.toHaveBeenCalled();
    expect(ui.shown).toContain("unavailable:block");
  });

  it("network lost during the capture: unavailable (IDV-33)", async () => {
    const { deps, ui } = setup({ provider: [{ type: "failed", error: "network" }] });
    await ensureVerified(deps, ui, credit);
    expect(ui.shown).toContain("unavailable:block");
  });

  it("another server error shows its message (IDV-37)", async () => {
    const { deps, ui } = setup();
    jest.spyOn(console, "warn").mockImplementation(() => {});
    deps.service.getRequirement.mockRejectedValueOnce(new VerificationError("other", "Mensaje del servidor"));
    await ensureVerified(deps, ui, credit);
    expect(ui.shown).toContain("unavailable:block:Mensaje del servidor");
  });

  it("turned off meanwhile: goes on and refreshes the policy (IDV-38)", async () => {
    const { deps, ui } = setup();
    deps.service.getRequirement.mockRejectedValueOnce(new VerificationError("disabled"));
    await expect(ensureVerified(deps, ui, credit)).resolves.toBe("not_required");
    expect(deps.refreshPolicy).toHaveBeenCalled();
  });
});

describe("verifyNewCustomer", () => {
  it("the organization doesn't verify at creation: not_required, no lookup (IDV-39)", async () => {
    const { deps, ui } = setup({ policy: { ...POLICY, on_customer_creation: false } });
    await expect(verifyNewCustomer(deps, ui, "1.023.456")).resolves.toEqual({ status: "not_required" });
    expect(deps.findCustomerIdByDocument).not.toHaveBeenCalled();
    expect(ui.opened).toBe(0);
  });

  it("found on the device: existing, no screens or network (IDV-40)", async () => {
    const { deps, ui } = setup({ local: "c9" });
    await expect(verifyNewCustomer(deps, ui, "1.023.456")).resolves.toEqual({ status: "existing", customerId: "c9" });
    expect(deps.findCustomerIdByDocument).toHaveBeenCalledWith("1023456");
    expect(ui.opened).toBe(0);
    expect(deps.service.lookupDocument).not.toHaveBeenCalled();
  });

  it("found by the server in this unit: existing, no session (IDV-41)", async () => {
    const { deps, ui } = setup();
    deps.service.lookupDocument.mockResolvedValueOnce({ ...LOOKUP, match: "this_unit", customerId: "c7" });
    await expect(verifyNewCustomer(deps, ui, "1023456")).resolves.toEqual({ status: "existing", customerId: "c7" });
    expect(deps.service.startSession).not.toHaveBeenCalled();
  });

  it("verified in another unit: verified with the known identity (IDV-42)", async () => {
    const { deps, ui } = setup();
    deps.service.lookupDocument.mockResolvedValueOnce({
      ...LOOKUP,
      match: "other_unit",
      requirement: { kind: "none", reason: "verified_in_other_unit" },
      customerStatus: "verified",
      identity: IDENTITY,
    });
    await expect(verifyNewCustomer(deps, ui, "1023456")).resolves.toEqual({ status: "verified", customerId: "reserved", identity: IDENTITY });
  });

  it("nothing to verify and nothing known: unverified, not as application (IDV-43)", async () => {
    const { deps, ui } = setup();
    deps.service.lookupDocument.mockResolvedValueOnce({ ...LOOKUP, requirement: { kind: "none", reason: "not_required" } });
    await expect(verifyNewCustomer(deps, ui, "1023456")).resolves.toEqual({ status: "unverified", customerId: "reserved", asPresale: false });
  });

  it("verifies with the reserved id and trigger customer_created (IDV-44/48)", async () => {
    const { deps, ui } = setup({ refresh: [session({ identity: IDENTITY })] });
    await expect(verifyNewCustomer(deps, ui, " 1.023.456 ")).resolves.toEqual({ status: "verified", customerId: "reserved", identity: IDENTITY });
    expect(deps.service.lookupDocument).toHaveBeenCalledWith(" 1.023.456 ");
    expect(deps.service.startSession).toHaveBeenCalledWith(expect.objectContaining({ customerId: "reserved", trigger: "customer_created" }));
  });

  it("in review allowing an application: unverified as application (IDV-45)", async () => {
    const { deps, ui } = setup({ refresh: [session({ status: "in_review", outcome: "allow_as_presale" })] });
    await expect(verifyNewCustomer(deps, ui, "1023456")).resolves.toEqual({ status: "unverified", customerId: "reserved", asPresale: true });
  });

  it("offline, continued as application: no reserved id (IDV-45)", async () => {
    const { deps, ui } = setup({ policy: { ...POLICY, when_unavailable: "allow_as_presale" } });
    deps.isOnline.mockResolvedValue(false);
    ui.unavailables = ["continue"];
    await expect(verifyNewCustomer(deps, ui, "1023456")).resolves.toEqual({ status: "unverified", customerId: null, asPresale: true });
  });

  it("declined and closed: blocked; consent refused: cancelled (IDV-46)", async () => {
    const declined = setup({ refresh: [session({ status: "declined", outcome: "blocked", declineReason: "face_mismatch" })] });
    await expect(verifyNewCustomer(declined.deps, declined.ui, "1023456")).resolves.toEqual({ status: "blocked" });
    const refused = setup();
    refused.ui.consent = [false];
    await expect(verifyNewCustomer(refused.deps, refused.ui, "1023456")).resolves.toEqual({ status: "cancelled" });
  });

  it("an API without lookup: not_required, the modal closes (IDV-47)", async () => {
    const { deps, ui } = setup();
    deps.service.lookupDocument.mockRejectedValueOnce(new VerificationError("not_supported"));
    await expect(verifyNewCustomer(deps, ui, "1023456")).resolves.toEqual({ status: "not_required" });
    expect(ui.closed).toBe(1);
  });
});
