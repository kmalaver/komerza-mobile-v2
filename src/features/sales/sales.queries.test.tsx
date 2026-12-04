import { onlineManager } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { ApiError } from "@/shared/api/api-error";
import { historyCache } from "@/shared/history/history-cache";
import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import {
  useCreatePresale,
  useCreateSale,
  useCustomerLoanState,
  useCustomerSales,
  usePresales,
  useCustomerHistory,
  useSale,
  useSaleCounts,
  useSaleOrHistory,
  useSales,
  useUpdateSale,
} from "./sales.queries";
import type { SaleInput, SaleQuery } from "./sales.types";

let mockIsFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockIsFocused }));

/**
 * In-memory stand-in for the local DB (jest has no SQLite): it behaves like
 * the real repository where the hooks can tell, including the change event
 * PowerSync fires after a write.
 */
jest.mock("./sales.repository", () => {
  const { invalidateTables } = jest.requireActual("@/shared/data/invalidate-tables");
  type MockSale = { id: string; customerId: string; amount: number; installments: number };
  const mockSales: MockSale[] = [];
  const mockPresales: { id: string; customerId: string }[] = [];
  let mockNextId = 1;
  const toItem = (sale: MockSale) => ({ ...sale, customer: null, total: sale.amount, paid: 0, status: "active" });
  return {
    salesRepository: {
      // Two per page, to cover paging; the filters are SQL, which jest can't run.
      listSales: async (_query: unknown, offset: number) => {
        const all = [...mockSales].reverse().map(toItem);
        return { items: all.slice(offset, offset + 2), nextOffset: offset + 2 < all.length ? offset + 2 : null };
      },
      countSales: async () => ({ today: mockSales.length, finished: 0, withPayment: 0, withoutPayment: 0 }),
      listCustomerSales: async (customerId: string) => mockSales.filter((s) => s.customerId === customerId).map(toItem),
      getSale: async (id: string) => {
        const sale = mockSales.find((s) => s.id === id);
        return sale ? { ...toItem(sale), history: [], files: [] } : null;
      },
      getCustomerLoanState: async (customerId: string) => ({
        hasActiveSale: mockSales.some((s) => s.customerId === customerId),
        hasPendingApplication: mockPresales.some((p) => p.customerId === customerId),
        isRenewal: false,
      }),
      listPresales: async () => [...mockPresales],
      createSale: async (input: SaleInput) => {
        const id = `s${mockNextId++}`;
        mockSales.push({ id, customerId: input.customerId, amount: input.amount, installments: input.installments });
        invalidateTables(["sales", "unit_cash_movements"]);
        return { id };
      },
      updateSale: async (id: string, input: SaleInput) => {
        Object.assign(mockSales.find((s) => s.id === id)!, { amount: input.amount, installments: input.installments });
        invalidateTables(["sales"]);
      },
      createPresale: async (input: SaleInput) => {
        const id = `p${mockNextId++}`;
        mockPresales.push({ id, customerId: input.customerId });
        invalidateTables(["presales"]);
        return { id };
      },
    },
  };
});

/** The server's history: "old" is a loan finished long ago, the rest don't exist. */
const mockFetchSale = jest.fn(async (id: string) => {
  if (id !== "old") throw new ApiError(404, "No encontramos el crédito", { code: "sale.not_found" });
  return { id: "old", amount: 100, history: [], files: [], remote: true };
});
const mockFetchCustomerSales = jest.fn(async (customerId: string) => ({
  items: customerId === "c9" ? [{ id: "old", createdAt: "2020-01-01T00:00:00Z" }] : [],
  nextCursor: null,
}));
jest.mock("./sales-history.service", () => ({
  salesHistoryService: {
    fetchSale: (id: string) => mockFetchSale(id),
    fetchCustomerSales: (customerId: string) => mockFetchCustomerSales(customerId),
  },
}));

const QUERY: SaleQuery = { search: "", filters: { scope: "today", payment: null } };

afterEach(() => {
  mockIsFocused = true;
  onlineManager.setOnline(true);
  historyCache.clear();
  mockFetchSale.mockClear();
  mockFetchCustomerSales.mockClear();
  jest.restoreAllMocks();
  resetQueryClient();
});

const input = (customerId: string, amount = 300_000): SaleInput => ({
  customerId,
  amount,
  interestRate: 20,
  installments: 12,
  frequency: "weekly",
  paymentDay: null,
  comments: "",
  newPhotos: [],
  removedFileIds: [],
  geo: null,
});

describe("sales queries", () => {
  it("a new loan shows in the list and blocks the customer, with no manual invalidation", async () => {
    const { result } = await renderHook(
      () => ({ list: useSales(QUERY), counts: useSaleCounts(), state: useCustomerLoanState("c1"), history: useCustomerSales("c1"), create: useCreateSale() }),
      { wrapper: QueryWrapper },
    );
    await waitFor(() => expect(result.current.list.data?.pages[0].items).toEqual([]));
    expect(result.current.state.data?.hasActiveSale).toBe(false);

    await act(async () => {
      await result.current.create.mutateAsync(input("c1"));
    });

    await waitFor(() => expect(result.current.list.data?.pages[0].items).toHaveLength(1));
    await waitFor(() => expect(result.current.counts.data?.today).toBe(1));
    await waitFor(() => expect(result.current.state.data?.hasActiveSale).toBe(true));
    await waitFor(() => expect(result.current.history.data).toHaveLength(1));
  });

  it("an edit refreshes the loan's detail", async () => {
    const { result } = await renderHook(() => ({ create: useCreateSale(), update: useUpdateSale() }), {
      wrapper: QueryWrapper,
    });
    let id = "";
    await act(async () => {
      ({ id } = await result.current.create.mutateAsync(input("c2")));
    });
    const detail = await renderHook(() => useSale(id), { wrapper: QueryWrapper });
    await waitFor(() => expect(detail.result.current.data?.amount).toBe(300_000));

    await act(async () => {
      await result.current.update.mutateAsync({ id, input: input("c2", 450_000) });
    });

    await waitFor(() => expect(detail.result.current.data?.amount).toBe(450_000));
  });

  it("an application shows in the applications list", async () => {
    const { result } = await renderHook(() => ({ list: usePresales(), create: useCreatePresale() }), {
      wrapper: QueryWrapper,
    });
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    const before = result.current.list.data?.length ?? 0;

    await act(async () => {
      await result.current.create.mutateAsync(input("c3"));
    });

    await waitFor(() => expect(result.current.list.data).toHaveLength(before + 1));
  });

  it("loads the next page when asked", async () => {
    const create = await renderHook(() => useCreateSale(), { wrapper: QueryWrapper });
    const list = await renderHook(() => useSales(QUERY), { wrapper: QueryWrapper });
    for (const customer of ["p1", "p2", "p3"]) {
      await act(async () => {
        await create.result.current.mutateAsync(input(customer));
      });
    }
    await waitFor(() => expect(list.result.current.hasNextPage).toBe(true));
    const first = list.result.current.data?.pages[0].items.length ?? 0;
    await act(async () => {
      await list.result.current.fetchNextPage();
    });
    await waitFor(() => expect(list.result.current.data?.pages.length).toBeGreaterThan(1));
    expect(first).toBe(2);
  });

  it("a missing loan reads as null", async () => {
    const { result } = await renderHook(() => useSale("nope"), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("an unfocused screen catches up when it's focused again", async () => {
    mockIsFocused = false;
    const create = await renderHook(() => useCreateSale(), { wrapper: QueryWrapper });
    const list = await renderHook(() => useSales(QUERY), { wrapper: QueryWrapper });
    await act(async () => {
      await create.result.current.mutateAsync(input("c4", 777));
    });

    mockIsFocused = true;
    await list.rerender({});
    await waitFor(() => expect(list.result.current.data?.pages[0].items.some((sale) => sale.amount === 777)).toBe(true));
  });
});

describe("sales history", () => {
  it("asks the server only for a loan the device doesn't have", async () => {
    const { result } = await renderHook(() => useSaleOrHistory("old"), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.state).toBe("ready"));
    expect(result.current.sale?.remote).toBe(true);

    const create = await renderHook(() => useCreateSale(), { wrapper: QueryWrapper });
    let id = "";
    await act(async () => {
      ({ id } = await create.result.current.mutateAsync(input("c8")));
    });
    const cacheRead = jest.spyOn(historyCache, "get");
    const local = await renderHook(() => useSaleOrHistory(id), { wrapper: QueryWrapper });
    await waitFor(() => expect(local.result.current.state).toBe("ready"));
    expect(mockFetchSale).toHaveBeenCalledTimes(1);
    // nor reads the cached copies
    expect(cacheRead).not.toHaveBeenCalled();
  });

  it("asks for the customer's older loans only once they show", async () => {
    const { result, rerender } = await renderHook(({ enabled }: { enabled: boolean }) => useCustomerHistory("c9", { enabled }), {
      wrapper: QueryWrapper,
      initialProps: { enabled: false },
    });
    await waitFor(() => expect(result.current.isPending).toBe(false));
    await act(async () => {
      await result.current.refetch();
    });
    expect(mockFetchCustomerSales).not.toHaveBeenCalled();

    await rerender({ enabled: true });
    await waitFor(() => expect(result.current.state).toBe("done"));
    expect(mockFetchCustomerSales).toHaveBeenCalledTimes(1);
  });

  it("tells a loan the server doesn't have from one it can't ask for", async () => {
    const missing = await renderHook(() => useSaleOrHistory("nope"), { wrapper: QueryWrapper });
    await waitFor(() => expect(missing.result.current.state).toBe("notFound"));

    onlineManager.setOnline(false);
    const offline = await renderHook(() => useSaleOrHistory("old"), { wrapper: QueryWrapper });
    await waitFor(() => expect(offline.result.current.state).toBe("offline"));
  });

  it("shows a cached loan offline", async () => {
    const online = await renderHook(() => useSaleOrHistory("old"), { wrapper: QueryWrapper });
    await waitFor(() => expect(online.result.current.state).toBe("ready"));
    await online.unmount();
    resetQueryClient();

    onlineManager.setOnline(false);
    const offline = await renderHook(() => useSaleOrHistory("old"), { wrapper: QueryWrapper });
    await waitFor(() => expect(offline.result.current.state).toBe("ready"));
    expect(mockFetchSale).toHaveBeenCalledTimes(1);
  });

  it("adds the customer's older loans after the device's", async () => {
    const create = await renderHook(() => useCreateSale(), { wrapper: QueryWrapper });
    await act(async () => {
      await create.result.current.mutateAsync(input("c9"));
    });
    const { result } = await renderHook(() => useCustomerHistory("c9", { enabled: true }), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.state).toBe("done"));
    // the order is mergeCustomerHistory's (sales.logic.test.ts)
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(result.current.items?.map((sale) => sale.id)).toContain("old");
  });
});
