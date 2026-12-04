import { create } from "zustand";

import { deviceStorage } from "@/shared/device-storage";

const SEEN_KEY = "sync_issues_seen";

function readSeen(): string[] {
  const raw = deviceStorage.getString(SEEN_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

/**
 * Sync issues the user already saw on the Errores screen, so the header shows
 * a dot only for new ones. Device only.
 */
type SyncIssuesSeenState = {
  seenIds: string[];
  /** Replaces the seen list with the issues shown now (forgets gone ones). */
  markSeen: (ids: string[]) => void;
};

export const useSyncIssuesSeen = create<SyncIssuesSeenState>()((set, get) => ({
  seenIds: readSeen(),
  markSeen: (ids) => {
    const seen = get().seenIds;
    if (ids.length === seen.length && ids.every((id) => seen.includes(id))) return;
    deviceStorage.set(SEEN_KEY, JSON.stringify(ids));
    set({ seenIds: ids });
  },
}));
