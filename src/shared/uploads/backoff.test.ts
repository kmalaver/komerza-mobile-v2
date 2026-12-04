import { isPermanentUploadError, nextBackoffMs } from "./backoff";

describe("nextBackoffMs", () => {
  it("doubles from 30 s, within [half, full] of the ceiling", () => {
    expect(nextBackoffMs(1, () => 0)).toBe(15_000);
    expect(nextBackoffMs(1, () => 1)).toBe(30_000);
    expect(nextBackoffMs(3, () => 1)).toBe(120_000);
  });

  it("caps at 30 minutes", () => {
    expect(nextBackoffMs(50, () => 1)).toBe(1_800_000);
  });
});

describe("isPermanentUploadError", () => {
  it.each([400, 403, 404, 413])("gives up on %i", (status) => {
    expect(isPermanentUploadError(status)).toBe(true);
  });

  it.each([401, 408, 429, 500, 503])("retries %i", (status) => {
    expect(isPermanentUploadError(status)).toBe(false);
  });
});
