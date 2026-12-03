import { StyleSheet } from "react-native";

import { Card, DataRow, IconState, SellCardHeader } from "@/components/ui";
import { SEMAPHORE_LOOK } from "@/features/sales/sale-look";
import { customerCode, lateInstallments } from "@/features/sales/sales.logic";
import type { SaleListItem } from "@/features/sales/sales.types";
import { useT } from "@/shared/i18n";
import { formatDateTime, formatMoney } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

/** The loan on top of the pay and missed-payment screens (COLL-27, Figma "client"; the date and the colored arrears come from legacy). */
export function LoanSummary({ sale }: { sale: SaleListItem }) {
  const t = useT();
  const text = t.collections.pay;
  const customer = sale.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() || "-" : "-";
  return (
    <Card style={styles.card}>
      <SellCardHeader
        name={name}
        alias={customer?.alias}
        subtitle={customer ? t.collections.card.customerId(customerCode(customer)) : undefined}
        avatar
      />
      {sale.createdAt ? <DataRow icon="calendar_today" label={text.created} value={formatDateTime(new Date(sale.createdAt))} /> : null}
      {customer?.documentNumber ? <DataRow icon="article_person" label={text.document} value={customer.documentNumber} /> : null}
      {/* Same as the loan detail: the arrears with the semaphore's color and state. */}
      <DataRow
        leading={
          sale.semaphore ? (
            <IconState size="sm" {...SEMAPHORE_LOOK[sale.semaphore.status]} accessibilityLabel={t.sales.semaphore[sale.semaphore.status]} />
          ) : undefined
        }
        icon={sale.semaphore ? undefined : "event_busy"}
        label={sale.semaphore ? `${text.lateInstallments} · ${t.sales.semaphore[sale.semaphore.status]}` : text.lateInstallments}
        value={String(lateInstallments(sale.semaphore))}
      />
      {/* COLL-27: never below zero. */}
      <DataRow strong label={text.totalBalance} value={formatMoney(Math.max(sale.total - sale.paid, 0))} />
    </Card>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
  }),
);
