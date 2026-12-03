import { addPushed, fromPush, INBOX_LIMIT, lookFor, mergeInbox, nextCursor, pruneReadIds, routeFor } from "./notifications.logic";
import type { AppNotification } from "./notifications.types";

const item = (id: string, receivedAt: string, extra: Partial<AppNotification> = {}): AppNotification => ({
  id,
  type: null,
  title: id,
  body: "",
  data: null,
  receivedAt,
  ...extra,
});

const OPENED = "2026-12-03T08:00:00Z";

describe("mergeInbox", () => {
  it("is empty without an open cash (NOTIF-11)", () => {
    expect(mergeInbox([item("a", "2026-12-03T09:00:00Z")], [], null)).toEqual([]);
  });

  it("drops cached entries from before the cash opened (NOTIF-12)", () => {
    const merged = mergeInbox([item("old", "2026-12-02T20:00:00Z"), item("a", "2026-12-03T09:00:00Z")], [], OPENED);
    expect(merged.map((i) => i.id)).toEqual(["a"]);
  });

  it("lets the server's copy win and sorts newest first (NOTIF-13/15)", () => {
    const merged = mergeInbox(
      [item("a", "2026-12-03T09:00:00Z", { title: "push" })],
      [item("a", "2026-12-03T09:00:00Z", { title: "server" }), item("b", "2026-12-03T10:00:00Z")],
      OPENED,
    );
    expect(merged.map((i) => [i.id, i.title])).toEqual([
      ["b", "b"],
      ["a", "server"],
    ]);
  });

  it("sorts by instant, whatever the offset or precision", () => {
    const merged = mergeInbox(
      [item("push", "2026-12-03T14:30:00.000Z")],
      [item("server", "2026-12-03T10:00:00-05:00")],
      OPENED,
    );
    expect(merged.map((i) => i.id)).toEqual(["server", "push"]);
  });

  it("keeps the newest 1000", () => {
    const many = Array.from({ length: INBOX_LIMIT + 5 }, (_, i) =>
      item(`n${i}`, new Date(Date.parse(OPENED) + i * 1000).toISOString()),
    );
    expect(mergeInbox([], many, OPENED)).toHaveLength(INBOX_LIMIT);
  });
});

describe("nextCursor", () => {
  it("is the newest fetched id (NOTIF-16)", () => {
    expect(nextCursor("0191", [item("0193", OPENED), item("0192", OPENED)])).toBe("0193");
  });

  it("stays when nothing came", () => {
    expect(nextCursor("0191", [])).toBe("0191");
  });
});

describe("addPushed", () => {
  const inbox = [item("a", OPENED, { title: "old" })];

  it("replaces a foreground push (NOTIF-22)", () => {
    expect(addPushed(inbox, item("a", OPENED, { title: "new" }), true)[0].title).toBe("new");
  });

  it("only adds a tapped push when missing (NOTIF-25)", () => {
    expect(addPushed(inbox, item("a", OPENED, { title: "new" }), false)).toBe(inbox);
    expect(addPushed(inbox, item("b", OPENED), false).map((i) => i.id)).toEqual(["b", "a"]);
  });
});

describe("fromPush", () => {
  it("uses the server's inbox id and type (NOTIF-21)", () => {
    const push = fromPush({
      notificationId: "os-1",
      title: "Aprobado",
      body: "Listo",
      additionalData: { notification_id: "srv-1", type: "presale_review", approved: true },
    });
    expect(push).toMatchObject({ id: "srv-1", type: "presale_review", title: "Aprobado", body: "Listo" });
  });

  it("falls back to OneSignal's id", () => {
    expect(fromPush({ notificationId: "os-1", body: "x" }).id).toBe("os-1");
  });
});

describe("pruneReadIds", () => {
  it("forgets ids no longer in the inbox (NOTIF-17)", () => {
    expect(pruneReadIds(["a", "gone"], [item("a", OPENED)])).toEqual(["a"]);
  });
});

describe("routeFor", () => {
  const typed = (type: string, data: Record<string, unknown>) => item("x", OPENED, { type, data });

  it("opens the loan of a payment approval (NOTIF-35)", () => {
    expect(routeFor(typed("payment_approval_review", { sale_id: "s1" }))).toEqual({
      pathname: "/sales/[id]",
      params: { id: "s1" },
    });
    expect(routeFor(typed("payment_approval_review", {}))).toBeNull();
  });

  it("opens the loan of an approved application, else the application (NOTIF-36/37)", () => {
    expect(routeFor(typed("presale_review", { approved: true, sale_id: "s1", presale_id: "p1" }))).toEqual({
      pathname: "/sales/[id]",
      params: { id: "s1" },
    });
    expect(routeFor(typed("presale_review", { approved: false, presale_id: "p1" }))).toEqual({
      pathname: "/presales/[id]",
      params: { id: "p1" },
    });
  });

  it("opens the approvals for an expense request (NOTIF-38)", () => {
    expect(routeFor(typed("pre_movement_review", { approved: true }))).toBe("/approvals");
  });

  it("goes nowhere for other kinds (NOTIF-39)", () => {
    expect(routeFor(item("x", OPENED))).toBeNull();
  });
});

describe("lookFor", () => {
  it("shows the office's verdict, or a bell", () => {
    expect(lookFor(item("x", OPENED, { type: "presale_review", data: { approved: true } })).tone).toBe("success");
    expect(lookFor(item("x", OPENED, { type: "presale_review", data: { approved: false } })).tone).toBe("error");
    expect(lookFor(item("x", OPENED)).icon).toBe("notifications");
  });
});
