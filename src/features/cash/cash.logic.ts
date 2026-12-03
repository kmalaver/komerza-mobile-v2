import type { CashCloseCheck, CountTotal, MovementTypeTotal } from "./cash.types";

/** HOME / close cash: collected over expected; 0 when nothing is expected. */
export function collectionProgress(collected: number, expected: number): number {
  return expected > 0 ? collected / expected : 0;
}

/** The snapshot's JSON array of sale ids; anything malformed is an empty list. */
export function parseSaleIds(json: string | null | undefined): string[] {
  try {
    const ids: unknown = JSON.parse(json ?? "[]");
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export type CloseBlocker =
  | { kind: "visits"; actual: number; expected: number }
  | { kind: "expenseRequests"; count: number }
  | { kind: "loanApplications"; count: number };

/** Legacy close_cash: every reason the cash can't close yet, in the legacy order. */
export function closeBlockers(check: CashCloseCheck): CloseBlocker[] {
  const blockers: CloseBlocker[] = [];
  if (check.actualVisits < check.expectedVisits) {
    blockers.push({ kind: "visits", actual: check.actualVisits, expected: check.expectedVisits });
  }
  if (check.pendingExpenseRequests > 0) blockers.push({ kind: "expenseRequests", count: check.pendingExpenseRequests });
  if (check.pendingLoanApplications > 0) blockers.push({ kind: "loanApplications", count: check.pendingLoanApplications });
  return blockers;
}

type MovementTypeRow = { id: string; category: string | null; name: string | null; count: number; amount: number };

/** CASH-21: incomes, and expenses + withdrawals ("egresos"), per type, biggest first. */
export function summarizeMovementTypes(rows: MovementTypeRow[]): {
  incomes: MovementTypeTotal[];
  outcomes: MovementTypeTotal[];
} {
  const toTotal = (row: MovementTypeRow): MovementTypeTotal => ({
    id: row.id,
    name: row.name ?? "",
    count: row.count,
    amount: row.amount,
  });
  const byAmount = (a: MovementTypeTotal, b: MovementTypeTotal) => b.amount - a.amount;
  return {
    incomes: rows.filter((row) => row.category === "income").map(toTotal).sort(byAmount),
    outcomes: rows
      .filter((row) => row.category === "expense" || row.category === "withdrawal")
      .map(toTotal)
      .sort(byAmount),
  };
}

/** Adds up the lines of a group (the bold "totales" row). */
export function sumTotals(lines: CountTotal[]): CountTotal {
  return lines.reduce((sum, line) => ({ count: sum.count + line.count, amount: sum.amount + line.amount }), {
    count: 0,
    amount: 0,
  });
}
