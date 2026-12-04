import { onlineManager } from "@tanstack/react-query";
import { render, screen, userEvent } from "@testing-library/react-native";

import { historyCache } from "@/shared/history/history-cache";
import { getT } from "@/shared/i18n";
import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import { CustomerDetailScreen } from "./customer-detail-screen";

let mockCanEdit = true;

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  router: { back: jest.fn() },
  Link: ({ children }: { children: unknown }) => children,
}));
// The toast pulls in Reanimated, which needs native code.
jest.mock("@/components/ui/toast", () => ({ showToast: jest.fn(), ToastHost: () => null }));
jest.mock("./customers.repository", () => ({
  customersRepository: {
    getCustomer: async (id: string) =>
      id === "c1"
        ? {
            id: "c1",
            consecutive: 77,
            createdAt: null,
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
          }
        : null,
    listReferences: async () => [],
    listDocumentTypes: async () => [{ id: "cc", code: "CC", name: "Cédula" }],
  },
}));
jest.mock("@/features/sales/sales.repository", () => ({
  salesRepository: {
    getUnit: async () => ({ canEditCustomer: mockCanEdit }),
    getCustomerLoanState: async () => ({ hasActiveSale: false, hasPendingApplication: false, isRenewal: false }),
    listCustomerSales: async () => [],
  },
}));

// The server's older loans: none.
jest.mock("@/features/sales/sales-history.service", () => ({
  salesHistoryService: { fetchCustomerSales: async () => ({ items: [], nextCursor: null }) },
}));

const text = getT().customers;

afterEach(() => {
  mockCanEdit = true;
  onlineManager.setOnline(true);
  historyCache.clear();
  resetQueryClient();
});

describe("CustomerDetailScreen", () => {
  it("shows the details, with '-' for what's empty", async () => {
    await render(<CustomerDetailScreen id="c1" />, { wrapper: QueryWrapper });
    expect(await screen.findAllByText("Juan Pérez")).toHaveLength(2); // header and Name
    expect(screen.getByText("1023456789")).toBeOnTheScreen();
    expect(screen.getByText("Calle 8")).toBeOnTheScreen();
    expect(screen.getAllByText("-").length).toBeGreaterThan(0);
  });

  it("says so when the customer doesn't exist", async () => {
    await render(<CustomerDetailScreen id="missing" />, { wrapper: QueryWrapper });
    expect(await screen.findByText(text.detail.notFound)).toBeOnTheScreen();
  });

  it("lists no references on the References tab", async () => {
    const user = userEvent.setup();
    await render(<CustomerDetailScreen id="c1" />, { wrapper: QueryWrapper });
    await user.press(await screen.findByRole("tab", { name: text.detail.tabs.references }));
    expect(await screen.findByText(text.references.empty)).toBeOnTheScreen();
  });

  it("has no loan history once the server has none either", async () => {
    const user = userEvent.setup();
    await render(<CustomerDetailScreen id="c1" />, { wrapper: QueryWrapper });
    await user.press(await screen.findByRole("tab", { name: text.detail.tabs.history }));
    expect(await screen.findByText(text.history.empty)).toBeOnTheScreen();
  });

  it("says the older loans need a connection when offline", async () => {
    onlineManager.setOnline(false);
    const user = userEvent.setup();
    await render(<CustomerDetailScreen id="c1" />, { wrapper: QueryWrapper });
    await user.press(await screen.findByRole("tab", { name: text.detail.tabs.history }));
    expect(await screen.findByText(text.history.needsConnection)).toBeOnTheScreen();
    expect(screen.queryByText(text.history.empty)).toBeNull();
  });

  it("disables Editar when the unit doesn't allow editing clients", async () => {
    mockCanEdit = false;
    await render(<CustomerDetailScreen id="c1" />, { wrapper: QueryWrapper });
    const edit = await screen.findByRole("button", { name: text.detail.edit });
    expect(edit).toBeDisabled();
  });
});
