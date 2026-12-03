import { activeFilterCount, DEFAULT_COLLECTION_FILTERS, isDefaultCollectionFilters, toggle } from "./collections.logic";

describe("collection filters", () => {
  it("opens on pending only (COLL-11)", () => {
    expect(DEFAULT_COLLECTION_FILTERS).toEqual({ statuses: ["pending"], frequencies: [], unscheduled: false });
    expect(isDefaultCollectionFilters(DEFAULT_COLLECTION_FILTERS)).toBe(true);
  });

  it("is no longer the default once anything else is picked", () => {
    expect(isDefaultCollectionFilters({ ...DEFAULT_COLLECTION_FILTERS, frequencies: ["daily"] })).toBe(false);
    expect(isDefaultCollectionFilters({ ...DEFAULT_COLLECTION_FILTERS, unscheduled: true })).toBe(false);
    expect(isDefaultCollectionFilters({ ...DEFAULT_COLLECTION_FILTERS, statuses: ["paid"] })).toBe(false);
    expect(isDefaultCollectionFilters({ ...DEFAULT_COLLECTION_FILTERS, statuses: [] })).toBe(false);
  });

  it("counts every picked option", () => {
    expect(activeFilterCount({ statuses: ["pending", "paid"], frequencies: ["weekly"], unscheduled: true })).toBe(4);
    expect(activeFilterCount({ statuses: [], frequencies: [], unscheduled: false })).toBe(0);
  });

  it("toggles membership (COLL-15)", () => {
    expect(toggle(["a"], "b")).toEqual(["a", "b"]);
    expect(toggle(["a", "b"], "a")).toEqual(["b"]);
  });
});
