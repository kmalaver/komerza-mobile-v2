import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { customerName } from "@/features/sales/sales.logic";
import { db } from "@/shared/db/database";
import {
  customers,
  movementTypes,
  salePayments,
  saleUnpayments,
  sales,
  unitCash,
  unitCashMovements,
} from "@/shared/db/schema";

import { latestActivity } from "./home.logic";
import type { ActivityItem, ActivityKind } from "./home.types";

/** Local reads for Home: the open cash's recent activity. */
export interface HomeRepository {
  /** HOME-30..32: loans, payments, missed payments and cash movements of the open cash, newest first. */
  listRecentActivity(limit: number): Promise<ActivityItem[]>;
}

const MOVEMENT_KINDS = ["expense", "withdrawal", "income"] as const;

type CustomerRow = { first_name: string | null; last_name: string | null; alias: string | null } | null;

function nameOf(customer: CustomerRow): string | null {
  if (!customer) return null;
  return customerName({ firstName: customer.first_name ?? "", lastName: customer.last_name ?? "", alias: customer.alias });
}

export const homeRepository: HomeRepository = {
  async listRecentActivity(limit) {
    const [cash] = await db.select({ id: unitCash.id }).from(unitCash).where(isNull(unitCash.closed_at)).limit(1);
    if (!cash) return [];

    const loanRows = await db
      .select({ sale: sales, customer: customers })
      .from(sales)
      .leftJoin(customers, eq(customers.id, sales.customer_id))
      .where(eq(sales.cash_id, cash.id))
      .orderBy(desc(sales.created_at))
      .limit(limit);
    const paymentRows = await db
      .select({ payment: salePayments, customer: customers })
      .from(salePayments)
      .innerJoin(unitCashMovements, eq(unitCashMovements.id, salePayments.movement_id))
      .leftJoin(sales, eq(sales.id, salePayments.sale_id))
      .leftJoin(customers, eq(customers.id, sales.customer_id))
      .where(eq(unitCashMovements.cash_id, cash.id))
      .orderBy(desc(salePayments.payment_date))
      .limit(limit);
    const unpaymentRows = await db
      .select({ unpayment: saleUnpayments, customer: customers })
      .from(saleUnpayments)
      .leftJoin(sales, eq(sales.id, saleUnpayments.sale_id))
      .leftJoin(customers, eq(customers.id, sales.customer_id))
      .where(eq(saleUnpayments.cash_id, cash.id))
      .orderBy(desc(saleUnpayments.created_at))
      .limit(limit);
    const category = sql<string>`coalesce(${unitCashMovements.category}, ${movementTypes.category})`;
    const movementRows = await db
      .select({ movement: unitCashMovements, typeName: movementTypes.name, category })
      .from(unitCashMovements)
      .leftJoin(movementTypes, eq(movementTypes.id, unitCashMovements.movement_type_id))
      .where(and(eq(unitCashMovements.cash_id, cash.id), inArray(category, [...MOVEMENT_KINDS])))
      .orderBy(desc(unitCashMovements.created_at))
      .limit(limit);

    const items: ActivityItem[] = [
      ...loanRows.map(({ sale, customer }) => ({
        id: sale.id,
        kind: "loan" as const,
        customerName: nameOf(customer),
        movementTypeName: null,
        amount: sale.total_amount ?? 0,
        occurredAt: sale.created_at ?? "",
      })),
      ...paymentRows.map(({ payment, customer }) => ({
        id: payment.id,
        kind: "payment" as const,
        customerName: nameOf(customer),
        movementTypeName: null,
        amount: payment.amount ?? 0,
        occurredAt: payment.payment_date ?? "",
      })),
      ...unpaymentRows.map(({ unpayment, customer }) => ({
        id: unpayment.id,
        kind: "unpayment" as const,
        customerName: nameOf(customer),
        movementTypeName: null,
        amount: 0,
        occurredAt: unpayment.created_at ?? "",
      })),
      ...movementRows.map(({ movement, typeName, category: kind }) => ({
        id: movement.id,
        kind: kind as ActivityKind,
        customerName: null,
        movementTypeName: typeName,
        amount: movement.amount ?? 0,
        occurredAt: movement.created_at ?? "",
      })),
    ];
    return latestActivity(items, limit);
  },
};
