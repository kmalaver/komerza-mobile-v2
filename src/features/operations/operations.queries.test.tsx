import { act, renderHook, waitFor } from "@testing-library/react-native";

import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import {
  useCreateExpenseRequest,
  useCreateMovement,
  useDeleteMovement,
  useExpenseRequests,
  useExpenseUsage,
  useMovement,
  useMovements,
} from "./operations.queries";
import type { MovementInput } from "./operations.types";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

/**
 * In-memory stand-in for the local DB (jest has no SQLite): it behaves like
 * the real repository where the hooks can tell, including the change event
 * PowerSync fires after a write.
 */
jest.mock("./operations.repository", () => {
  const { invalidateTables } = jest.requireActual("@/shared/data/invalidate-tables");
  type MockRow = { id: string; category: string; amount: number; comments: string; createdAt: string };
  const mockMovements: MockRow[] = [];
  const mockRequests: MockRow[] = [];
  let mockNextId = 1;
  const toItem = (row: MockRow) => ({
    ...row,
    editable: true,
    movementTypeId: "type-1",
    movementTypeName: "Gasolina",
  });
  return {
    operationsRepository: {
      listMovements: async () => [...mockMovements].reverse().map(toItem),
      getMovement: async (id: string) => {
        const row = mockMovements.find((m) => m.id === id);
        return row ? { ...toItem(row), files: [] } : null;
      },
      getExpenseUsage: async () => {
        const expenses = mockMovements.filter((m) => m.category === "expense");
        return { amount: expenses.reduce((sum, m) => sum + m.amount, 0), count: expenses.length };
      },
      listExpenseRequests: async () =>
        mockRequests.map((row) => ({ ...toItem(row), status: "pending", rejectReason: null })),
      createMovement: async (input: MovementInput) => {
        const id = `m${mockNextId++}`;
        mockMovements.push({ id, category: input.category, amount: input.amount, comments: input.comments, createdAt: new Date().toISOString() });
        invalidateTables(["unit_cash_movements"]);
        return { id };
      },
      deleteMovement: async (id: string) => {
        mockMovements.splice(mockMovements.findIndex((m) => m.id === id), 1);
        invalidateTables(["unit_cash_movements"]);
      },
      createExpenseRequest: async (input: MovementInput) => {
        const id = `r${mockNextId++}`;
        mockRequests.push({ id, category: input.category, amount: input.amount, comments: input.comments, createdAt: new Date().toISOString() });
        invalidateTables(["pre_movements"]);
        return { id };
      },
    },
  };
});

afterEach(() => {
  resetQueryClient();
});

const expense: MovementInput = {
  category: "expense",
  movementTypeId: "type-1",
  amount: 75_000,
  comments: "Tanqueo",
  newPhotos: [],
  removedFileIds: [],
};

function useOperations() {
  return {
    list: useMovements(),
    usage: useExpenseUsage(),
    requests: useExpenseRequests(),
    create: useCreateMovement(),
    remove: useDeleteMovement(),
    request: useCreateExpenseRequest(),
  };
}

describe("operations queries", () => {
  it("refreshes the list and the expense usage after a create, with no manual invalidation", async () => {
    const { result } = await renderHook(useOperations, { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    const before = result.current.list.data?.length ?? 0;

    await act(() => result.current.create.mutateAsync(expense));

    await waitFor(() => expect(result.current.list.data).toHaveLength(before + 1));
    await waitFor(() => expect(result.current.usage.data?.count).toBeGreaterThan(0));
  });

  it("removes a deleted movement from the list", async () => {
    const { result } = await renderHook(useOperations, { wrapper: QueryWrapper });
    const { id } = await act(() => result.current.create.mutateAsync(expense));
    await waitFor(() => expect(result.current.list.data?.some((m) => m.id === id)).toBe(true));

    await act(() => result.current.remove.mutateAsync(id));

    await waitFor(() => expect(result.current.list.data?.some((m) => m.id === id)).toBe(false));
  });

  it("returns null for a movement that doesn't exist", async () => {
    const { result } = await renderHook(() => useMovement("missing"), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("lists a sent request as pending, without touching the expense usage", async () => {
    const { result } = await renderHook(useOperations, { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.usage.isSuccess).toBe(true));
    const usageBefore = result.current.usage.data;

    await act(() => result.current.request.mutateAsync({ ...expense, amount: 999_000 }));

    await waitFor(() => expect(result.current.requests.data).toHaveLength(1));
    expect(result.current.requests.data?.[0]?.status).toBe("pending");
    expect(result.current.usage.data).toEqual(usageBefore);
  });
});
