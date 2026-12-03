import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { selectIsPaired, usePairing } from "@/features/pairing/pairing-store";
import { queryClient } from "@/shared/query-client";

import { useNotificationsRead } from "./notifications-store";
import { addPushed, mergeInbox, nextCursor } from "./notifications.logic";
import { notificationsService } from "./notifications.service";
import { notificationsStorage } from "./notifications.storage";
import type { AppNotification } from "./notifications.types";

/**
 * The inbox: the server's list (online) over the copy kept on the device,
 * which shows at once and offline (NOTIF-18). Fetch errors are silent: the
 * cached list stays.
 */
export const notificationsKeys = {
  inbox: ["notifications", "inbox"] as const,
};

/** NOTIF-08: fresh for 30 s. */
const INBOX_STALE_MS = 30_000;

async function refreshInbox(): Promise<AppNotification[]> {
  const page = await notificationsService.fetchInbox(notificationsStorage.getCursor());
  const inbox = mergeInbox(notificationsStorage.getInbox(), page.items, page.openedAt);
  notificationsStorage.setInbox(inbox);
  notificationsStorage.setCursor(page.openedAt === null ? null : nextCursor(notificationsStorage.getCursor(), page.items));
  useNotificationsRead.getState().prune(inbox);
  return inbox;
}

function inboxQuery(enabled: boolean) {
  return {
    queryKey: notificationsKeys.inbox,
    queryFn: refreshInbox,
    // Shown right away, but stale, so the server is asked too.
    initialData: () => notificationsStorage.getInbox(),
    initialDataUpdatedAt: 0,
    staleTime: INBOX_STALE_MS,
    networkMode: "online" as const,
    retry: 1,
    // Back from the background (pushes may have come meanwhile), if older than 30 s.
    refetchOnWindowFocus: true,
    // NOTIF-07: only while paired.
    enabled,
  };
}

/**
 * The inbox, newest first. Observed only while its screen is focused; with
 * `refetchOnMount: "always"` it's asked again on every focus.
 */
export function useNotifications({ refetchOnMount }: { refetchOnMount?: "always" } = {}) {
  const isPaired = usePairing(selectIsPaired);
  const isFocused = useIsFocused();
  return useQuery({ ...inboxQuery(isPaired), refetchOnMount: refetchOnMount ?? true, subscribed: isFocused });
}

/** NOTIF-30: entries not opened yet (the bell's dot). */
export function useUnreadCount() {
  const { data } = useNotifications();
  const readIds = new Set(useNotificationsRead((s) => s.readIds));
  return (data ?? []).filter((item) => !readIds.has(item.id)).length;
}

/**
 * A push into the inbox, outside React (OneSignal listeners): a foreground one
 * replaces its entry; a tapped one is added if missing and marked read. Then
 * the server's list is asked again (NOTIF-22/25).
 */
export function addPushedNotification(item: AppNotification, { tapped }: { tapped: boolean }) {
  const inbox = addPushed(notificationsStorage.getInbox(), item, !tapped);
  notificationsStorage.setInbox(inbox);
  queryClient.setQueryData(notificationsKeys.inbox, inbox);
  if (tapped) useNotificationsRead.getState().markRead(item.id);
  void queryClient.invalidateQueries({ queryKey: notificationsKeys.inbox });
}

// NOTIF-40: an unpair wipes the inbox, the cursor and the read ids.
usePairing.subscribe((state, prev) => {
  if (prev.token !== null && state.token === null) {
    notificationsStorage.clear();
    useNotificationsRead.getState().reset();
    queryClient.removeQueries({ queryKey: notificationsKeys.inbox });
  }
});
