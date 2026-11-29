/**
 * Tables of the synced local DB that queries can depend on.
 *
 * TODO: derive from the Drizzle schema once the DB exists
 * (`keyof typeof schema`), so a renamed table breaks the build.
 */
export type TableName = "sales" | "customers" | "sale_payments" | "unit_cash" | "cities";
