import { create } from "zustand";

import { pruneReadIds } from "./notifications.logic";
import { notificationsStorage } from "./notifications.storage";
import type { AppNotification } from "./notifications.types";

/** Which inbox entries were opened (NOTIF-28): device only, kept in the notifications storage. */
type NotificationsReadState = {
  readIds: string[];
  markRead: (id: string) => void;
  /** NOTIF-17: forgets ids no longer in the inbox. */
  prune: (inbox: AppNotification[]) => void;
  reset: () => void;
};

export const useNotificationsRead = create<NotificationsReadState>()((set, get) => ({
  readIds: notificationsStorage.getReadIds(),
  markRead: (id) => {
    if (get().readIds.includes(id)) return;
    const readIds = [...get().readIds, id];
    notificationsStorage.setReadIds(readIds);
    set({ readIds });
  },
  prune: (inbox) => {
    const readIds = pruneReadIds(get().readIds, inbox);
    if (readIds.length === get().readIds.length) return;
    notificationsStorage.setReadIds(readIds);
    set({ readIds });
  },
  reset: () => set({ readIds: [] }),
}));
