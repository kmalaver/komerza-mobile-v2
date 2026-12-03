import { act, renderHook, waitFor } from "@testing-library/react-native";

import { LocalWriteError } from "@/shared/data/local-write-error";
import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import {
  useAddReference,
  useCreateCustomer,
  useCustomer,
  useDeleteReference,
  useDocumentTypes,
  useReferences,
  useUpdateCustomer,
  useUpdateReference,
} from "./customers.queries";
import type { NewCustomer } from "./customers.types";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

/** In-memory stand-in for the local DB (jest has no SQLite), with the duplicate-document rule. */
jest.mock("./customers.repository", () => {
  const { LocalWriteError: MockError } = jest.requireActual("@/shared/data/local-write-error");
  const { invalidateTables } = jest.requireActual("@/shared/data/invalidate-tables");
  const mockDocuments = new Set<string>();
  const mockCustomers = new Map<string, { id: string; documentNumber: string }>();
  let mockReferences: { id: string; customerId: string; name: string }[] = [];
  return {
    customersRepository: {
      getCustomer: async (id: string) => mockCustomers.get(id) ?? null,
      updateCustomer: async (id: string, customer: { documentNumber: string }) => {
        const taken = [...mockCustomers.values()].some((c) => c.id !== id && c.documentNumber === customer.documentNumber);
        if (taken) throw new MockError("customer.document_taken", "taken");
        mockCustomers.set(id, { id, documentNumber: customer.documentNumber });
        invalidateTables(["customers"]);
      },
      listReferences: async (customerId: string) => mockReferences.filter((r) => r.customerId === customerId).reverse(),
      addReference: async (customerId: string, reference: { name: string }) => {
        mockReferences.push({ id: `r${mockReferences.length + 1}`, customerId, name: reference.name });
        invalidateTables(["customer_references"]);
      },
      updateReference: async (id: string, reference: { name: string }) => {
        mockReferences = mockReferences.map((r) => (r.id === id ? { ...r, name: reference.name } : r));
        invalidateTables(["customer_references"]);
      },
      deleteReference: async (id: string) => {
        mockReferences = mockReferences.filter((r) => r.id !== id);
        invalidateTables(["customer_references"]);
      },
      listDocumentTypes: async () => [{ id: "cc", code: "CC", name: "Cédula" }],
      createCustomer: async (customer: { documentNumber: string }) => {
        if (mockDocuments.has(customer.documentNumber)) throw new MockError("customer.document_taken", "taken");
        mockDocuments.add(customer.documentNumber);
        const id = `c${mockDocuments.size}`;
        mockCustomers.set(id, { id, documentNumber: customer.documentNumber });
        return { id };
      },
    },
  };
});

afterEach(() => resetQueryClient());

const customer: NewCustomer = {
  documentTypeId: "cc",
  documentNumber: "1023456789",
  firstName: "Juan",
  lastName: "Pérez",
  alias: "Juancho",
  birthDate: null,
  email: "",
  phoneNumber: "3001234567",
  address: "Calle 8",
  neighborhood: "",
  comments: "",
};

describe("customers queries", () => {
  it("lists the document types", async () => {
    const { result } = await renderHook(() => useDocumentTypes(), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.data).toEqual([{ id: "cc", code: "CC", name: "Cédula" }]));
  });

  it("creates a customer and refuses the same document twice", async () => {
    const { result } = await renderHook(() => useCreateCustomer(), { wrapper: QueryWrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ customer, reference: null })).resolves.toEqual({ id: "c1" });
    });
    await act(async () => {
      await expect(result.current.mutateAsync({ customer, reference: null })).rejects.toBeInstanceOf(LocalWriteError);
    });
  });

  it("reads a customer, and null when it doesn't exist", async () => {
    const created = await renderHook(() => useCreateCustomer(), { wrapper: QueryWrapper });
    await act(async () => {
      await created.result.current.mutateAsync({ customer: { ...customer, documentNumber: "5550001" }, reference: null });
    });
    const known = await renderHook(() => useCustomer("c2"), { wrapper: QueryWrapper });
    await waitFor(() => expect(known.result.current.data?.documentNumber).toBe("5550001"));
    const missing = await renderHook(() => useCustomer("nope"), { wrapper: QueryWrapper });
    await waitFor(() => expect(missing.result.current.data).toBeNull());
  });

  it("an edit can't take another customer's document, but can keep its own", async () => {
    const { result } = await renderHook(() => useUpdateCustomer("c1"), { wrapper: QueryWrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(customer)).resolves.toBeUndefined();
    });
    await act(async () => {
      await expect(result.current.mutateAsync({ ...customer, documentNumber: "5550001" })).rejects.toBeInstanceOf(LocalWriteError);
    });
  });

  it("references are added, edited and deleted with no manual invalidation", async () => {
    const list = await renderHook(() => useReferences("c1"), { wrapper: QueryWrapper });
    const add = await renderHook(() => useAddReference("c1"), { wrapper: QueryWrapper });
    const edit = await renderHook(() => useUpdateReference("r1"), { wrapper: QueryWrapper });
    const remove = await renderHook(() => useDeleteReference(), { wrapper: QueryWrapper });
    const reference = { name: "Ana", phoneNumber: "3001234567", email: "", address: "", comments: "" };

    await waitFor(() => expect(list.result.current.data).toEqual([]));
    await act(async () => {
      await add.result.current.mutateAsync(reference);
    });
    await waitFor(() => expect(list.result.current.data?.map((r) => r.name)).toEqual(["Ana"]));
    await act(async () => {
      await edit.result.current.mutateAsync({ ...reference, name: "Ana María" });
    });
    await waitFor(() => expect(list.result.current.data?.map((r) => r.name)).toEqual(["Ana María"]));
    await act(async () => {
      await remove.result.current.mutateAsync("r1");
    });
    await waitFor(() => expect(list.result.current.data).toEqual([]));
  });
});
