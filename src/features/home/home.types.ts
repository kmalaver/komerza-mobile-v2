/** Kinds of the open cash's recent activity (HOME-31/33). */
export type ActivityKind = "loan" | "payment" | "unpayment" | "expense" | "withdrawal" | "income";

/** One line of Home's recent activity. */
export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  /** "(alias) First Last" when the line belongs to a customer. */
  customerName: string | null;
  /** Cash movements: the movement type's name. */
  movementTypeName: string | null;
  /** 0 for missed payments. */
  amount: number;
  /** ISO timestamp; sorts the list. */
  occurredAt: string;
};
