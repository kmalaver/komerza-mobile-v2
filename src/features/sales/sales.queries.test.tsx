import { act, renderHook, waitFor } from "@testing-library/react-native";

import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import {
  useCreatePresale,
  useCreateSale,
  useCustomerLoanState,
  usePresales,
  useSale,
  useSales,
  useUpdateSale,
} from "./sales.queries";
import type { SaleInput } from "./sales.types";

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
      listCashSales: async () => [...mockSales].reverse().map(toItem),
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

afterEach(() => {
  mockIsFocused = true;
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
  geo: null,
});

describe("sales queries", () => {
  it("a new loan shows in the list and blocks the customer, with no manual invalidation", async () => {
    const { result } = await renderHook(
      () => ({ list: useSales(), state: useCustomerLoanState("c1"), create: useCreateSale() }),
      { wrapper: QueryWrapper },
    );
    await waitFor(() => expect(result.current.list.data).toEqual([]));
    expect(result.current.state.data?.hasActiveSale).toBe(false);

    await act(async () => {
      await result.current.create.mutateAsync(input("c1"));
    });

    await waitFor(() => expect(result.current.list.data).toHaveLength(1));
    await waitFor(() => expect(result.current.state.data?.hasActiveSale).toBe(true));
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

  it("a missing loan reads as null", async () => {
    const { result } = await renderHook(() => useSale("nope"), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("an unfocused screen catches up when it's focused again", async () => {
    mockIsFocused = false;
    const create = await renderHook(() => useCreateSale(), { wrapper: QueryWrapper });
    const list = await renderHook(() => useSales(), { wrapper: QueryWrapper });
    await act(async () => {
      await create.result.current.mutateAsync(input("c4", 777));
    });

    mockIsFocused = true;
    await list.rerender({});
    await waitFor(() => expect(list.result.current.data?.some((sale) => sale.amount === 777)).toBe(true));
  });
});
