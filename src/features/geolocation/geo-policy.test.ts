import { usePairing } from "@/features/pairing/pairing-store";

import { refreshGeoPolicy, useGeoPolicy } from "./geo-policy";

const mockGet = jest.fn();
jest.mock("@/shared/api/api-client", () => ({ api: { get: (...args: unknown[]) => mockGet(...args) } }));
// The token never hydrates on its own: each test sets it.
jest.mock("@/features/pairing/token-storage", () => ({
  tokenStorage: { get: () => new Promise(() => {}), set: jest.fn(), clear: jest.fn() },
}));

const BODY = { enabled: true, sales_mode: "required", collections_mode: "optional" };

async function cacheFor(token: string) {
  usePairing.setState({ token });
  mockGet.mockResolvedValueOnce(BODY);
  await refreshGeoPolicy({ force: true });
}

beforeEach(() => mockGet.mockReset());

describe("geo policy cache", () => {
  it("applies the cached policy once the token is read at startup (GEO-12)", async () => {
    await cacheFor("token-a");
    // Cold start: the module loads before the token comes from secure storage.
    usePairing.setState({ token: null });
    expect(useGeoPolicy.getState().policy).toBeNull();

    usePairing.setState({ token: "token-a" });

    expect(useGeoPolicy.getState().policy).toMatchObject({ enabled: true, salesMode: "required" });
  });

  it("reads as none for another device token, and refreshes at once (GEO-10, GEO-13)", async () => {
    await cacheFor("token-a");

    usePairing.setState({ token: "token-b" });

    expect(useGeoPolicy.getState().policy).toBeNull();
    mockGet.mockResolvedValueOnce(BODY);
    await refreshGeoPolicy();
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
