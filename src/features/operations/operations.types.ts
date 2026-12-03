/** Categories the collector can create; the data also has `sale` and `payment`. */
export const MOVEMENT_CATEGORIES = ["income", "withdrawal", "expense"] as const;
export type MovementCategory = (typeof MOVEMENT_CATEGORIES)[number];

/** Money direction stored in `type`: incomes add to the cash, the rest subtract. */
export type MovementDirection = "income" | "outcome";

export type ReviewStatus = "pending" | "approved" | "rejected";

export type MovementFile = {
  id: string;
  /** Local copy while the device has it, otherwise the public media URL. */
  uri: string;
};

/**
 * A manual cash movement of the open cash, as the app uses it. Code says
 * `movement`; the user sees "Movimiento / Transaction" (see GLOSSARY).
 */
export type Movement = {
  id: string;
  /** Shown category; anything outside the three (e.g. `sale`) is shown as expense (OPS-08). */
  category: MovementCategory;
  /** Only the three manual categories can be edited or deleted (LI-173). */
  editable: boolean;
  movementTypeId: string;
  /** Null when the type isn't on the device (deleted or inactive elsewhere). */
  movementTypeName: string | null;
  amount: number;
  comments: string;
  /** ISO timestamp. */
  createdAt: string;
  files: MovementFile[];
};

/** A "pre-egreso": a movement the office must approve before it counts. */
export type ExpenseRequest = Omit<Movement, "editable"> & {
  status: ReviewStatus;
  /** The office's reason, as written, when rejected. */
  rejectReason: string | null;
};

export type MovementListItem = Omit<Movement, "files">;
export type ExpenseRequestListItem = Omit<ExpenseRequest, "files">;

export type MovementType = { id: string; name: string };

/** Expenses of the open cash so far, for the daily limits (OPS-21). */
export type ExpenseUsage = { amount: number; count: number };

/** What a create or update writes. Photos are local URIs, already compressed. */
export type MovementInput = {
  category: MovementCategory;
  movementTypeId: string;
  amount: number;
  comments: string;
  newPhotos: string[];
  /** Existing file rows to remove (update only). */
  removedFileIds: string[];
};
