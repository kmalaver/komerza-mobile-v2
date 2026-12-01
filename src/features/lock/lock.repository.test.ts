import { matchesPassword } from "./lock.repository";

jest.mock("@/shared/db/database", () => ({ db: {} }));
jest.mock("@/shared/db/schema", () => ({ devices: {} }));

describe("matchesPassword", () => {
  it("matches the exact stored value", () => {
    expect(matchesPassword("1234", "1234")).toBe(true);
  });

  it("rejects a different value", () => {
    expect(matchesPassword("1234", "1235")).toBe(false);
  });

  it("rejects everything without a device row", () => {
    expect(matchesPassword(null, "")).toBe(false);
    expect(matchesPassword(undefined, "1234")).toBe(false);
  });
});
