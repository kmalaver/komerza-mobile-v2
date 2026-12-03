import { StyleSheet } from "react-native";

import { Card, DataRow, SellCardHeader } from "@/components/ui";
import { customerCode, lateInstallments } from "@/features/sales/sales.logic";
import type { SaleListItem } from "@/features/sales/sales.types";
import { useT } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

/** The loan on top of the pay and missed-payment screens (COLL-27, Figma "client"). */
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
      {customer?.documentNumber ? <DataRow icon="article_person" label={text.document} value={customer.documentNumber} /> : null}
      <DataRow icon="event_busy" label={text.lateInstallments} value={String(lateInstallments(sale.semaphore))} />
      <DataRow strong label={text.totalBalance} value={formatMoney(sale.total - sale.paid)} />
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
