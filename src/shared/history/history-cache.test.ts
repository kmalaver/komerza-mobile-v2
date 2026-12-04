import { HISTORY_MAX_AGE_MS, HISTORY_MAX_ENTRIES, historyCache, keysToPrune } from "./history-cache";

const NOW = 1_800_000_000_000;

describe("keysToPrune", () => {
  it("drops entries unused for longer than the max age", () => {
    expect(keysToPrune({ fresh: NOW - 1000, old: NOW - HISTORY_MAX_AGE_MS - 1 }, NOW)).toEqual(["old"]);
  });

  it("keeps only the most recently used over the cap", () => {
    const index = Object.fromEntries(Array.from({ length: HISTORY_MAX_ENTRIES + 2 }, (_, i) => [`k${i}`, NOW - i]));
    expect(keysToPrune(index, NOW)).toEqual([`k${HISTORY_MAX_ENTRIES}`, `k${HISTORY_MAX_ENTRIES + 1}`]);
  });
});

describe("historyCache", () => {
  afterEach(() => {
    jest.useRealTimers();
    historyCache.clear();
  });

  it("returns what was stored, with when it was fetched", () => {
    jest.useFakeTimers({ now: NOW });
    historyCache.set("a", { items: [1] });
    expect(historyCache.get("a")).toEqual({ data: { items: [1] }, fetchedAt: NOW });
  });

  it("forgets an entry not used for longer than the max age", () => {
    jest.useFakeTimers({ now: NOW });
    historyCache.set("a", 1);
    jest.setSystemTime(NOW + HISTORY_MAX_AGE_MS + 1);
    expect(historyCache.get("a")).toBeNull();
  });

  it("counts a read as a use", () => {
    jest.useFakeTimers({ now: NOW });
    historyCache.set("a", 1);
    jest.setSystemTime(NOW + HISTORY_MAX_AGE_MS - 1);
    historyCache.get("a");
    jest.setSystemTime(NOW + HISTORY_MAX_AGE_MS + 1);
    expect(historyCache.get("a")?.data).toBe(1);
  });

  it("clear wipes everything", () => {
    historyCache.set("a", 1);
    historyCache.clear();
    expect(historyCache.get("a")).toBeNull();
  });
});
