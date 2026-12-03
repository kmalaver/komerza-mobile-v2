import { canContinue, fallbackStatus, mayRequire, normalizeDocument, verifiedFields } from "./identity.rules";
import type { Policy } from "./identity.types";

const POLICY: Policy = {
  enabled: true,
  checks: "identity_and_liveness",
  on_customer_creation: false,
  on_credit_if_unverified: false,
  reauth_mode: "off",
  reauth_interval_days: 0,
  identity_validity_days: 0,
  reuse_window_minutes: 0,
  on_review: "block",
  when_unavailable: "block",
  configured: true,
};

describe("mayRequire", () => {
  it("never without a policy or when off (IDV-01)", () => {
    expect(mayRequire(null, "credit")).toBe(false);
    expect(mayRequire({ ...POLICY, enabled: false, on_credit_if_unverified: true }, "credit")).toBe(false);
  });

  it("at creation only with on_customer_creation (IDV-02)", () => {
    expect(mayRequire({ ...POLICY, on_credit_if_unverified: true }, "customer_created")).toBe(false);
    expect(mayRequire({ ...POLICY, on_customer_creation: true }, "customer_created")).toBe(true);
  });

  it("for a loan with any of its three rules (IDV-03)", () => {
    expect(mayRequire(POLICY, "credit")).toBe(false);
    expect(mayRequire({ ...POLICY, on_credit_if_unverified: true }, "credit")).toBe(true);
    expect(mayRequire({ ...POLICY, reauth_mode: "every_credit" }, "credit")).toBe(true);
    expect(mayRequire({ ...POLICY, identity_validity_days: 365 }, "credit")).toBe(true);
  });
});

describe("gate status", () => {
  it("fallbacks (IDV-08)", () => {
    expect(fallbackStatus("allow_as_presale")).toBe("allow_as_presale");
    expect(fallbackStatus("block")).toBe("blocked");
  });

  it("which statuses go on (IDV-07)", () => {
    expect(["not_required", "verified", "allow_as_presale"].every((s) => canContinue(s as never))).toBe(true);
    expect(canContinue("blocked")).toBe(false);
    expect(canContinue("cancelled")).toBe(false);
  });
});

describe("normalizeDocument (IDV-06)", () => {
  it.each([
    ["1.023.456-7", "10234567"],
    [" 0001023456 ", "1023456"],
    ["gola900517hdfrpn09", "GOLA900517HDFRPN09"],
    ["Ñ-12", "Ñ12"],
    ["-. 000", ""],
    [null, ""],
  ])("%p → %p", (input, expected) => {
    expect(normalizeDocument(input)).toBe(expected);
  });
});

describe("verifiedFields (CUST-22/23)", () => {
  it("only what the document gave", () => {
    const fields = verifiedFields({ firstName: "Ana", lastName: "", documentNumber: "123456", documentTypeId: null, birthDate: null });
    expect([...fields]).toEqual(["firstName", "documentNumber"]);
    expect(verifiedFields(null).size).toBe(0);
  });
});
