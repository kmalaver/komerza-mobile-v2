import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { useSyncIssuesSeen } from "./sync-issues-seen-store";
import { syncNow } from "./sync-now";
import { syncRepository } from "./sync.repository";

export const syncKeys = {
  all: ["sync"] as const,
  pending: () => [...syncKeys.all, "pending"] as const,
  storage: () => [...syncKeys.all, "storage"] as const,
  photos: () => [...syncKeys.all, "photos"] as const,
  issues: () => [...syncKeys.all, "issues"] as const,
};

export const syncQueries = {
  pending: () =>
    queryOptions({
      queryKey: syncKeys.pending(),
      queryFn: () => syncRepository.getPending(),
      meta: { tables: ["ps_crud", "upload_queue"] },
    }),
  storage: () =>
    queryOptions({
      queryKey: syncKeys.storage(),
      queryFn: () => syncRepository.getStorage(),
      meta: { tables: ["ps_crud", "upload_queue"] },
    }),
  photos: () =>
    queryOptions({
      queryKey: syncKeys.photos(),
      queryFn: () => syncRepository.listQueuedPhotos(),
      meta: { tables: ["upload_queue"] },
    }),
  issues: () =>
    queryOptions({
      queryKey: syncKeys.issues(),
      queryFn: () => syncRepository.listIssues(),
      meta: { tables: ["sync_rejections", "upload_queue"] },
    }),
};

export function useSyncPending() {
  const isFocused = useIsFocused();
  return useQuery({ ...syncQueries.pending(), subscribed: isFocused });
}

export function useSyncStorage() {
  const isFocused = useIsFocused();
  return useQuery({ ...syncQueries.storage(), subscribed: isFocused });
}

export function useQueuedPhotos() {
  const isFocused = useIsFocused();
  return useQuery({ ...syncQueries.photos(), subscribed: isFocused });
}

export function useSyncIssues() {
  const isFocused = useIsFocused();
  return useQuery({ ...syncQueries.issues(), subscribed: isFocused });
}

/** Issues not seen yet on the Errores screen. */
export function useUnseenIssueCount() {
  const issues = useSyncIssues().data ?? [];
  const seen = new Set(useSyncIssuesSeen((s) => s.seenIds));
  return issues.filter((issue) => !seen.has(issue.id)).length;
}

/** "Sincronizar ahora"; see syncNow. Needs a connection (the button is disabled offline). */
export function useSyncNow() {
  return useMutation({ mutationFn: syncNow, networkMode: "online" });
}
