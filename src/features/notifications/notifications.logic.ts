import type { Href } from "expo-router";

import type { IconName, IconStateTone } from "@/components/ui";

import type { AppNotification } from "./notifications.types";

/** NOTIF-15: the inbox keeps the newest 1000. */
export const INBOX_LIMIT = 1000;

/** By instant, not text: the server's and the push's timestamps may differ in offset or precision. */
const newestFirst = (a: AppNotification, b: AppNotification) =>
  (Date.parse(b.receivedAt) || 0) - (Date.parse(a.receivedAt) || 0);

/**
 * NOTIF-11..15: the server's inbox over the cached one. No open cash empties
 * it; entries from before the cash opened are dropped; the server's copy wins
 * over a push-made one with the same id.
 */
export function mergeInbox(cached: AppNotification[], fetched: AppNotification[], openedAt: string | null) {
  if (openedAt === null) return [];
  const opened = Date.parse(openedAt);
  const byId = new Map<string, AppNotification>();
  for (const item of cached) if (Date.parse(item.receivedAt) >= opened) byId.set(item.id, item);
  for (const item of fetched) byId.set(item.id, item);
  return [...byId.values()].sort(newestFirst).slice(0, INBOX_LIMIT);
}

/** NOTIF-16: the newest server id (UUIDv7, time ordered); unchanged when nothing came. */
export function nextCursor(cursor: string | null, fetched: AppNotification[]): string | null {
  return fetched.reduce<string | null>((max, item) => (max === null || item.id > max ? item.id : max), cursor);
}

/**
 * A push into the inbox: in the foreground it replaces an entry with the same
 * id (NOTIF-22); a tap only adds it when missing (NOTIF-25).
 */
export function addPushed(inbox: AppNotification[], item: AppNotification, replace: boolean): AppNotification[] {
  const exists = inbox.some((entry) => entry.id === item.id);
  if (exists && !replace) return inbox;
  return [item, ...inbox.filter((entry) => entry.id !== item.id)].slice(0, INBOX_LIMIT);
}

/** NOTIF-21: the inbox id the server put in the push, else OneSignal's, else now. */
export function fromPush(push: {
  notificationId?: string;
  title?: string;
  body: string;
  additionalData?: object;
}): AppNotification {
  const data = (push.additionalData ?? null) as Record<string, unknown> | null;
  const now = new Date();
  return {
    id: stringOf(data?.notification_id) ?? push.notificationId ?? String(now.getTime()),
    type: stringOf(data?.type),
    title: push.title ?? "",
    body: push.body,
    data,
    receivedAt: now.toISOString(),
  };
}

/** NOTIF-17: read ids of entries no longer in the inbox are forgotten. */
export function pruneReadIds(readIds: string[], inbox: AppNotification[]): string[] {
  const ids = new Set(inbox.map((item) => item.id));
  return readIds.filter((id) => ids.has(id));
}

/** NOTIF-35..39: the screen an entry opens; null when it has none. */
export function routeFor(item: AppNotification): Href | null {
  const data = item.data ?? {};
  const saleId = stringOf(data.sale_id);
  const presaleId = stringOf(data.presale_id);
  switch (item.type) {
    case "payment_approval_review":
      return saleId ? { pathname: "/sales/[id]", params: { id: saleId } } : null;
    case "presale_review":
      // An approved application became a loan: open the loan.
      if (data.approved === true && saleId) return { pathname: "/sales/[id]", params: { id: saleId } };
      return presaleId ? { pathname: "/presales/[id]", params: { id: presaleId } } : null;
    case "pre_movement_review":
      return "/approvals";
    default:
      return null;
  }
}

/** Icon tile per entry (Figma "notificacion"): the office's verdict, or a plain bell. */
export function lookFor(item: AppNotification): { icon: IconName; tone: IconStateTone } {
  const approved = item.data?.approved;
  if (item.type === null || typeof approved !== "boolean") return { icon: "notifications", tone: "neutral" };
  return approved ? { icon: "check", tone: "success" } : { icon: "close", tone: "error" };
}

function stringOf(value: unknown): string | null {
  if (typeof value === "string" && value !== "") return value;
  if (typeof value === "number") return String(value);
  return null;
}
