import { act, renderHook, waitFor } from "@testing-library/react-native";
import dayjs from "dayjs";

import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import type { NewSale } from "./new-sale-schema";
import { useCreateSale, useSale, useSales } from "./sales.queries";

let mockIsFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockIsFocused }));

afterEach(() => {
  mockIsFocused = true;
  resetQueryClient();
});

const newSale: NewSale = {
  customerName: "Ana Pérez",
  documentNumber: "12345678",
  phone: undefined,
  cityId: null,
  amount: 300_000,
  installments: 10,
  frequency: "weekly",
  firstPaymentDate: dayjs().add(1, "day").format("YYYY-MM-DD"),
};

function useSalesScreen() {
  return { list: useSales(), create: useCreateSale() };
}

describe("sales queries", () => {
  it("lists loans, newest first", async () => {
    const { result } = await renderHook(useSales, { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((sale) => sale.customerName)).toEqual([
      "María Fernanda López",
      "Carlos Andrés Gómez",
      "Luz Marina Restrepo",
    ]);
  });

  it("returns null for a loan that doesn't exist", async () => {
    const { result } = await renderHook(() => useSale("missing"), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("refreshes the list after a create, with no manual invalidation", async () => {
    const { result } = await renderHook(useSalesScreen, { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    const before = result.current.list.data?.length ?? 0;

    await act(() => result.current.create.mutateAsync(newSale));

    await waitFor(() => expect(result.current.list.data).toHaveLength(before + 1));
    expect(result.current.list.data?.[0]?.customerName).toBe("Ana Pérez");
  });

  it("waits for focus before refetching an unfocused screen", async () => {
    const { result, rerender } = await renderHook(useSalesScreen, { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    const before = result.current.list.data?.length ?? 0;

    mockIsFocused = false;
    await rerender({});
    await act(() => result.current.create.mutateAsync(newSale));
    // Marked stale, but the hidden screen doesn't refetch.
    expect(result.current.list.data).toHaveLength(before);

    mockIsFocused = true;
    await rerender({});
    await waitFor(() => expect(result.current.list.data).toHaveLength(before + 1));
  });
});
