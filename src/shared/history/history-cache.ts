import { createMMKV } from "react-native-mmkv";

/**
 * Copies of server-built history views (data the device no longer syncs, e.g.
 * loans finished long ago), so they show at once and offline for a while.
 * Not synced data, so its own MMKV, wiped on unpair (history-query.ts).
 *
 * An entry lives HISTORY_MAX_AGE_MS since it was last used, and only the
 * HISTORY_MAX_ENTRIES most recently used are kept. Pruned on each write, never
 * at startup (nothing runs until the history is used). Queries refetch it once
 * older than HISTORY_STALE_MS (history-query.ts).
 */
export const HISTORY_MAX_AGE_MS = 7 * 24 * 60 * 60_000;
export const HISTORY_MAX_ENTRIES = 100;

export type CachedHistory<T> = { data: T; fetchedAt: number };

const storage = createMMKV({ id: "history" });

/**
 * key → last used (ms). Kept in memory once read, so a miss (most lookups: the
 * device usually has the data) touches neither MMKV nor JSON.
 */
const INDEX_KEY = "index";
const entryKey = (key: string) => `entry:${key}`;

function readJson<T>(key: string): T | null {
  const raw = storage.getString(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

let memoryIndex: Record<string, number> | null = null;
const readIndex = () => (memoryIndex ??= readJson<Record<string, number>>(INDEX_KEY) ?? {});
const writeIndex = (index: Record<string, number>) => {
  memoryIndex = index;
  storage.set(INDEX_KEY, JSON.stringify(index));
};

/** The keys to drop: unused for longer than the max age, then the least recently used over the cap. */
export function keysToPrune(index: Record<string, number>, now: number): string[] {
  const byRecent = Object.entries(index).sort(([, a], [, b]) => b - a);
  return byRecent.filter(([, usedAt], position) => now - usedAt > HISTORY_MAX_AGE_MS || position >= HISTORY_MAX_ENTRIES).map(([key]) => key);
}

export const historyCache = {
  /** The cached copy, if still kept; reading it counts as a use. */
  get<T>(key: string): CachedHistory<T> | null {
    const index = readIndex();
    if (index[key] === undefined || Date.now() - index[key] > HISTORY_MAX_AGE_MS) return null;
    const entry = readJson<CachedHistory<T>>(entryKey(key));
    if (!entry) return null;
    writeIndex({ ...index, [key]: Date.now() });
    return entry;
  },

  set<T>(key: string, data: T) {
    const now = Date.now();
    storage.set(entryKey(key), JSON.stringify({ data, fetchedAt: now } satisfies CachedHistory<T>));
    writeIndex({ ...readIndex(), [key]: now });
    historyCache.prune();
  },

  prune() {
    const index = readIndex();
    const drop = keysToPrune(index, Date.now());
    if (drop.length === 0) return;
    for (const key of drop) {
      storage.remove(entryKey(key));
      delete index[key];
    }
    writeIndex(index);
  },

  clear() {
    memoryIndex = null;
    storage.clearAll();
  },
};
