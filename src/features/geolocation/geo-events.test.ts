import type { Tx } from "@/shared/db/database";

import { insertGeoEvent } from "./geo-events";

jest.mock("@powersync/drizzle-driver", () => ({ DrizzleAppSchema: class {} }));

describe("insertGeoEvent", () => {
  it("keeps the operation when the geo row can't be written (GEO-68)", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const tx = {
      insert: () => ({ values: () => Promise.reject(new Error("disk full")) }),
    } as unknown as Tx;

    await expect(
      insertGeoEvent(tx, {
        geo: { status: "ok", latitude: 4.6, longitude: -74.1, accuracy: 10, isMocked: false, capturedAt: null },
        operation: "payment",
        refId: "p1",
        saleId: "s1",
        customerId: "c1",
        occurredAt: "2026-12-03T10:00:00.000Z",
      }),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
