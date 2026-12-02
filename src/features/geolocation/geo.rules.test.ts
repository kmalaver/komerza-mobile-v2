import { evaluate, isFresh, modeFor, parsePolicy, type Capture, type GeoPolicy } from "./geo.rules";

const policy: GeoPolicy = {
  enabled: true,
  salesMode: "required",
  collectionsMode: "optional",
  maxAccuracyM: 100,
  maxFixAgeS: 120,
  rejectMocked: true,
};

const fix = (overrides: Partial<NonNullable<Capture["fix"]>> = {}): Capture => ({
  status: "ok",
  fix: { latitude: 4.6, longitude: -74.1, accuracy: 20, isMocked: false, capturedAt: "2026-12-01T10:00:00Z", ...overrides },
});

describe("parsePolicy", () => {
  it("reads the API body", () => {
    expect(
      parsePolicy({ enabled: true, sales_mode: "required", collections_mode: "optional", max_accuracy_m: 50, max_fix_age_s: 0, reject_mocked: true }),
    ).toEqual({ ...policy, maxAccuracyM: 50, maxFixAgeS: 0 });
  });

  it("treats a body without a boolean `enabled` as no policy", () => {
    expect(parsePolicy({ enabled: "yes" })).toBeNull();
    expect(parsePolicy(null)).toBeNull();
  });

  it("defaults out-of-range limits and unknown modes", () => {
    expect(parsePolicy({ enabled: true, sales_mode: "strict", max_accuracy_m: 5, max_fix_age_s: 901 })).toEqual({
      enabled: true,
      salesMode: "off",
      collectionsMode: "off",
      maxAccuracyM: 100,
      maxFixAgeS: 120,
      rejectMocked: false,
    });
  });
});

describe("modeFor", () => {
  it("is off without a policy or when disabled", () => {
    expect(modeFor(null, "sale")).toBe("off");
    expect(modeFor({ ...policy, enabled: false }, "sale")).toBe("off");
  });

  it("uses the sales mode for loans and applications, collections otherwise", () => {
    expect(modeFor(policy, "sale")).toBe("required");
    expect(modeFor(policy, "presale")).toBe("required");
    expect(modeFor(policy, "payment")).toBe("optional");
  });
});

describe("isFresh", () => {
  const now = Date.parse("2026-12-01T10:02:00Z");
  it("accepts up to the max age, inclusive", () => {
    expect(isFresh("2026-12-01T10:00:00Z", 120, now)).toBe(true);
    expect(isFresh("2026-12-01T09:59:59Z", 120, now)).toBe(false);
    expect(isFresh(null, 120, now)).toBe(false);
    expect(isFresh("nope", 120, now)).toBe(false);
  });
});

describe("evaluate", () => {
  it("optional always proceeds, storing why there's no fix", () => {
    expect(evaluate({ status: "denied", fix: null }, policy, "optional")).toEqual({
      proceed: true,
      record: { status: "denied", latitude: null, longitude: null, accuracy: null, isMocked: false, capturedAt: null },
    });
  });

  it("optional keeps an imprecise or mocked fix, marked", () => {
    const result = evaluate(fix({ accuracy: 300, isMocked: true }), policy, "optional");
    expect(result).toMatchObject({ proceed: true, record: { status: "low_accuracy", latitude: 4.6, isMocked: true } });
  });

  it("stores an ok fix with bad coordinates as an error", () => {
    expect(evaluate(fix({ latitude: Number.NaN }), policy, "optional")).toMatchObject({
      proceed: true,
      record: { status: "error", latitude: null },
    });
  });

  it("required blocks without a fix, with its reason", () => {
    expect(evaluate({ status: "services_off", fix: null }, policy, "required")).toEqual({ proceed: false, reason: "services_off" });
  });

  it("required needs a known accuracy within the limit (inclusive)", () => {
    expect(evaluate(fix({ accuracy: null }), policy, "required")).toEqual({ proceed: false, reason: "low_accuracy" });
    expect(evaluate(fix({ accuracy: 101 }), policy, "required")).toEqual({ proceed: false, reason: "low_accuracy" });
    expect(evaluate(fix({ accuracy: 100 }), policy, "required")).toMatchObject({ proceed: true, record: { status: "ok" } });
  });

  it("required rejects mocked fixes only when the policy says so, after the accuracy check", () => {
    expect(evaluate(fix({ isMocked: true }), policy, "required")).toEqual({ proceed: false, reason: "mocked" });
    expect(evaluate(fix({ isMocked: true }), { ...policy, rejectMocked: false }, "required")).toMatchObject({ proceed: true });
    expect(evaluate(fix({ isMocked: true, accuracy: 500 }), policy, "required")).toEqual({ proceed: false, reason: "low_accuracy" });
  });
});
