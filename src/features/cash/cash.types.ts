/** The unit's open cash box, as the app uses it. Only the open one is on the device. */
export type Cash = {
  id: string;
  cashNumber: number | null;
  /** ISO date (YYYY-MM-DD). */
  businessDate: string | null;
  /** ISO timestamp. */
  openedAt: string | null;
  initialAmount: number;
};
