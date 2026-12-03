import { render, screen, userEvent } from "@testing-library/react-native";

import { getT } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { QueryWrapper, resetQueryClient } from "@/shared/testing/query-wrapper";

import type { Unit } from "./unit.types";
import { UnitDetailsCard } from "./unit-details-card";

let mockUnit: Unit | null = null;
let mockCashNumber: number | null = null;

jest.mock("expo-router", () => ({ useIsFocused: () => true }));
// The card only reads; keep the API client and the native DB out of the test.
jest.mock("@/features/cash/cash.service", () => ({ cashService: {} }));
jest.mock("@/features/cash/pending-changes", () => ({}));
jest.mock("./unit.repository", () => ({
  unitRepository: { get: async () => mockUnit },
}));
jest.mock("@/features/cash/cash.repository", () => ({
  cashRepository: {
    getCurrent: async () =>
      mockCashNumber === null
        ? null
        : { id: "c1", cashNumber: mockCashNumber, businessDate: null, openedAt: null, initialAmount: 0 },
  },
}));

afterEach(() => {
  mockUnit = null;
  mockCashNumber = null;
  resetQueryClient();
});

const t = getT().access.unit;

describe("UnitDetailsCard", () => {
  it("starts open and folds on press", async () => {
    mockUnit = { unitNumber: "u-5002", name: null, loanLimit: 1_000_000, dailyExpenseLimit: null, dailyExpenseCountLimit: null };
    mockCashNumber = 15141234;
    const user = userEvent.setup();
    await render(<UnitDetailsCard />, { wrapper: QueryWrapper });

    const header = screen.getByRole("button", { name: t.title });
    expect(header).toBeExpanded();
    expect(await screen.findByText("U-5002")).toBeOnTheScreen();
    expect(await screen.findByText("15141234")).toBeOnTheScreen();
    expect(screen.getByText(formatMoney(1_000_000))).toBeOnTheScreen();
    expect(screen.getByText("--")).toBeOnTheScreen();

    await user.press(header);

    expect(header).toBeCollapsed();
    expect(screen.queryByText(t.number)).not.toBeOnTheScreen();
  });

  it("shows placeholders before the first sync", async () => {
    await render(<UnitDetailsCard />, { wrapper: QueryWrapper });

    expect(await screen.findByText("-")).toBeOnTheScreen();
    expect(screen.getAllByText("--")).toHaveLength(3);
  });
});
