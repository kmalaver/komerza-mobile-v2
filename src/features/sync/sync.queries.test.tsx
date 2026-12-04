import { act, renderHook, waitFor } from "@testing-library/react-native";

import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import { useSyncIssuesSeen } from "./sync-issues-seen-store";
import { useUnseenIssueCount } from "./sync.queries";
import type { SyncIssue } from "./sync.types";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));
jest.mock("./sync-now", () => ({ syncNow: jest.fn() }));

const mockIssues: SyncIssue[] = [];
jest.mock("./sync.repository", () => {
  const { invalidateTables } = jest.requireActual("@/shared/data/invalidate-tables");
  return {
    syncRepository: { listIssues: async () => [...mockIssues] },
    mockAddIssue: (issue: SyncIssue) => {
      mockIssues.push(issue);
      invalidateTables(["sync_rejections"]);
    },
  };
});
const { mockAddIssue } = jest.requireMock("./sync.repository") as { mockAddIssue: (issue: SyncIssue) => void };

const rejected = (id: string): SyncIssue => ({
  kind: "rejected",
  id,
  code: "cash_closed",
  message: "",
  table: "sale_payments",
  rowId: null,
  createdAt: "2026-12-03T09:00:00.000Z",
});

afterEach(() => {
  mockIssues.length = 0;
  useSyncIssuesSeen.getState().markSeen([]);
  resetQueryClient();
});

describe("useUnseenIssueCount", () => {
  it("counts issues not seen yet, and new ones as they arrive", async () => {
    mockIssues.push(rejected("a"), rejected("b"));
    const { result } = await renderHook(() => useUnseenIssueCount(), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current).toBe(2));

    await act(async () => useSyncIssuesSeen.getState().markSeen(["a", "b"]));
    expect(result.current).toBe(0);

    await act(async () => mockAddIssue(rejected("c")));
    await waitFor(() => expect(result.current).toBe(1));
  });
});
