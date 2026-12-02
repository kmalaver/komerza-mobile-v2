import {
  MOVEMENT_CATEGORIES,
  type ExpenseUsage,
  type Movement,
  type MovementCategory,
  type MovementDirection,
  type ReviewStatus,
} from "./operations.types";

/** OPS-15: incomes add to the cash; expenses and withdrawals subtract. */
export function directionFor(category: MovementCategory): MovementDirection {
  return category === "income" ? "income" : "outcome";
}

export function isMovementCategory(value: unknown): value is MovementCategory {
  return MOVEMENT_CATEGORIES.includes(value as MovementCategory);
}

/** OPS-14: an unknown route param falls back to expense. */
export function toMovementCategory(value: unknown): MovementCategory {
  return isMovementCategory(value) ? value : "expense";
}

/**
 * How a stored category is shown: other categories (e.g. a server-made
 * `sale` with a type) look like an expense (OPS-08) and can't be edited or
 * deleted, so loans and the cash stay in sync (LI-173).
 */
export function toShownCategory(value: string | null): { category: MovementCategory; editable: boolean } {
  return isMovementCategory(value) ? { category: value, editable: true } : { category: "expense", editable: false };
}

/** OPS-09/39: anything that isn't approved or rejected is still pending. */
export function toReviewStatus(value: string | null): ReviewStatus {
  return value === "approved" || value === "rejected" ? value : "pending";
}

type Limits = {
  /** Money per cash; null or 0 = no limit. */
  amount: number | null;
  /** Expenses per cash; null or 0 = no limit. */
  count: number | null;
};

/**
 * OPS-20/22: whether saving this expense would go over the unit's limits.
 * `original` is the amount of the movement being edited: it's already in
 * `usage`, so it's swapped for the new amount and doesn't count twice.
 */
export function checkExpenseLimits({
  usage,
  limits,
  amount,
  original,
}: {
  usage: ExpenseUsage;
  limits: Limits;
  amount: number;
  original?: number;
}) {
  const isEdit = original !== undefined;
  const total = usage.amount - (original ?? 0) + amount;
  const count = usage.count + (isEdit ? 0 : 1);
  return {
    total,
    amountExceeded: (limits.amount ?? 0) > 0 && total > (limits.amount ?? 0),
    countReached: (limits.count ?? 0) > 0 && count > (limits.count ?? 0),
  };
}

/**
 * Tab filter plus search (OPS-04): trimmed, case-insensitive, over the type
 * name, comments, amount and the category's label.
 */
export function filterMovements<T extends Pick<Movement, "category" | "movementTypeName" | "comments" | "amount">>(
  movements: readonly T[],
  {
    search,
    category,
    categoryLabel,
  }: { search: string; category: MovementCategory | "all"; categoryLabel: (c: MovementCategory) => string },
): T[] {
  const query = normalize(search.trim());
  return movements.filter((movement) => {
    if (category !== "all" && movement.category !== category) return false;
    if (query === "") return true;
    return [movement.movementTypeName ?? "", movement.comments, String(movement.amount), categoryLabel(movement.category)]
      .some((field) => normalize(field).includes(query));
  });
}

/** Lowercase without accents, so "credito" finds "Crédito". */
function normalize(text: string) {
  // Combining marks, as in Select (Hermes-safe; no Unicode property escapes).
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
