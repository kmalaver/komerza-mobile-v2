/** The unit's open cash box, as the app uses it. */
export type Cash = {
  id: string;
  cashNumber: number | null;
  /** ISO date (YYYY-MM-DD). */
  businessDate: string | null;
  /** ISO timestamp. */
  openedAt: string | null;
  initialAmount: number;
};

/** Amounts of the open cash, for Home's cash card. */
export type CashSummary = {
  /** Initial amount plus incomes minus outcomes so far. */
  currentAmount: number;
  initialAmount: number;
  /** Payments in cash or electronic. */
  collectedAmount: number;
  /** What the cash is expected to collect (server snapshot at opening). */
  expectedCollection: number;
  /** collected / expected, 0..∞ (1 = 100 %); 0 when nothing is expected. */
  progress: number;
};

/** What blocks closing the cash: unvisited loans and requests still under review. */
export type CashCloseCheck = {
  /** Loans in the cash's snapshot. */
  expectedVisits: number;
  /** Of those, the ones with a payment or a missed payment in the cash. */
  actualVisits: number;
  pendingExpenseRequests: number;
  /**
   * Every one on the device, not filtered by cash. Legacy counted the unit's
   * from any cash; the v2 stream only syncs the last cash's.
   */
  pendingLoanApplications: number;
};

/** Count and money of one line of the close summary. */
export type CountTotal = { count: number; amount: number };

/** Movements of one type, for the close summary's breakdown. */
export type MovementTypeTotal = CountTotal & { id: string; name: string };

/** Everything the close-cash screen shows (legacy close_cash, CASH-19..29). */
export type CashCloseSummary = CashSummary &
  CashCloseCheck & {
    /** Loans made in the cash (CASH-20), split by renewal. */
    newLoans: CountTotal;
    renewedLoans: CountTotal;
    /** CASH-24: payments by method; `total` is cash + electronic. */
    collectedCash: number;
    collectedElectronic: number;
    /** CASH-25: payments for loans outside the snapshot (already inside cash/electronic). */
    collectedExtra: number;
    /** CASH-21: movements with a type, by type; incomes, and expenses + withdrawals. */
    incomes: MovementTypeTotal[];
    outcomes: MovementTypeTotal[];
  };
