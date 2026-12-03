import { api } from "@/shared/api/api-client";

import type { AppNotification, InboxPage } from "./notifications.types";

type ApiNotification = {
  id: string;
  type?: string | null;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
  created_at: string;
};

type ApiInbox = { items: ApiNotification[] | null; opened_at: string | null; has_more: boolean };

/** The device's inbox on the server (online only; the cached copy covers offline). */
export interface NotificationsService {
  /**
   * NOTIF-09/10: without a cursor, the whole inbox in one request; with one,
   * only newer entries, page after page while the server has more.
   */
  fetchInbox(after: string | null): Promise<InboxPage>;
}

function toNotification(item: ApiNotification): AppNotification {
  return {
    id: item.id,
    type: item.type ?? null,
    title: item.title,
    body: item.message,
    data: item.data ?? null,
    receivedAt: item.created_at,
  };
}

export const notificationsService: NotificationsService = {
  async fetchInbox(after) {
    const items: AppNotification[] = [];
    let cursor = after;
    for (;;) {
      const page = await api.get<ApiInbox>("/devices/notifications", { query: { after: cursor ?? undefined } });
      const pageItems = (page.items ?? []).map(toNotification);
      items.push(...pageItems);
      if (cursor === null || !page.has_more || pageItems.length === 0) {
        return { items, openedAt: page.opened_at };
      }
      cursor = pageItems.reduce((max, item) => (item.id > max ? item.id : max), cursor);
    }
  },
};
