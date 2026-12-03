import { createMMKV } from "react-native-mmkv";

import type { AppNotification } from "./notifications.types";

/**
 * The inbox kept on the device (NOTIF-18): shown at once and offline, then
 * refreshed from the server. Not synced data (the server only sends it), so
 * it lives in its own MMKV, wiped on unpair (NOTIF-40). Read status is
 * device-only (NOTIF-28).
 */
const storage = createMMKV({ id: "notifications" });

const INBOX_KEY = "inbox";
const CURSOR_KEY = "cursor";
const READ_KEY = "read_ids";

function readJson<T>(key: string, fallback: T): T {
  const raw = storage.getString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const notificationsStorage = {
  getInbox: () => readJson<AppNotification[]>(INBOX_KEY, []),
  setInbox: (inbox: AppNotification[]) => storage.set(INBOX_KEY, JSON.stringify(inbox)),
  getCursor: () => storage.getString(CURSOR_KEY) ?? null,
  setCursor: (cursor: string | null) => (cursor === null ? storage.remove(CURSOR_KEY) : storage.set(CURSOR_KEY, cursor)),
  getReadIds: () => readJson<string[]>(READ_KEY, []),
  setReadIds: (ids: string[]) => storage.set(READ_KEY, JSON.stringify(ids)),
  clear: () => storage.clearAll(),
};
