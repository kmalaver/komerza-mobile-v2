import { act, renderHook, waitFor } from "@testing-library/react-native";

import { LocalWriteError } from "@/shared/data/local-write-error";
import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import { useCreateCustomer, useDocumentTypes } from "./customers.queries";
import type { NewCustomer } from "./customers.types";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

/** In-memory stand-in for the local DB (jest has no SQLite), with the duplicate-document rule. */
jest.mock("./customers.repository", () => {
  const { LocalWriteError: MockError } = jest.requireActual("@/shared/data/local-write-error");
  const mockDocuments = new Set<string>();
  return {
    customersRepository: {
      listDocumentTypes: async () => [{ id: "cc", code: "CC", name: "Cédula" }],
      createCustomer: async (customer: { documentNumber: string }) => {
        if (mockDocuments.has(customer.documentNumber)) throw new MockError("customer.document_taken", "taken");
        mockDocuments.add(customer.documentNumber);
        return { id: `c${mockDocuments.size}` };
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
});
