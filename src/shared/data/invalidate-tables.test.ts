import { queryClient } from "@/shared/query-client";

import { invalidateTables } from "./invalidate-tables";

afterEach(() => queryClient.clear());

async function seed(key: string, tables?: ("sales" | "customers")[]) {
  await queryClient.prefetchQuery({
    queryKey: [key],
    queryFn: () => key,
    meta: tables && { tables },
  });
}

const isInvalidated = (key: string) => queryClient.getQueryState([key])?.isInvalidated;

describe("invalidateTables", () => {
  it("marks only the queries that read a changed table as stale", async () => {
    await seed("sales-list", ["sales"]);
    await seed("customers", ["customers"]);
    await seed("no-tables");

    invalidateTables(["sales"]);

    expect(isInvalidated("sales-list")).toBe(true);
    expect(isInvalidated("customers")).toBe(false);
    expect(isInvalidated("no-tables")).toBe(false);
  });

  it("does nothing for an empty change", async () => {
    await seed("sales-list", ["sales"]);
    invalidateTables([]);
    expect(isInvalidated("sales-list")).toBe(false);
  });
});
