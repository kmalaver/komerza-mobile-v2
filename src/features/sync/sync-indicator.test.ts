import { getSyncIndicator } from "./sync-indicator";

describe("getSyncIndicator", () => {
  it("is synced with nothing pending", () => {
    expect(getSyncIndicator({ online: true, pending: 0, unseenIssues: 0 })).toEqual({
      state: "synced",
      icon: "cloud_done",
      showDot: false,
    });
  });

  it("tells pending apart from offline with pending", () => {
    expect(getSyncIndicator({ online: true, pending: 2, unseenIssues: 0 }).state).toBe("pending");
    expect(getSyncIndicator({ online: false, pending: 2, unseenIssues: 0 }).state).toBe("offline");
  });

  it("is synced offline when nothing waits", () => {
    expect(getSyncIndicator({ online: false, pending: 0, unseenIssues: 0 }).state).toBe("synced");
  });

  it("shows unseen issues first, with a dot", () => {
    expect(getSyncIndicator({ online: false, pending: 3, unseenIssues: 1 })).toEqual({
      state: "issues",
      icon: "sync_problem",
      showDot: true,
    });
  });
});
