/** The unit this device belongs to, as the app uses it. */
export type Unit = {
  unitNumber: string | null;
  name: string | null;
  /** Money; null when the unit has none. */
  loanLimit: number | null;
  /** Money per day; null when the unit has none. */
  dailyExpenseLimit: number | null;
  /** Expenses allowed per cash; null or 0 when unlimited. */
  dailyExpenseCountLimit: number | null;
};
