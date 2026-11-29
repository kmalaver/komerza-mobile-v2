import { LegendList } from "@legendapp/list/react-native";
import { Link } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { useSales } from "@/features/sales/sales.queries";
import type { SaleListItem } from "@/features/sales/sales.types";
import { useT, type Messages } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

const ROW_HEIGHT = 72;

/** Loans of the unit, newest first. Reads local data: works offline. */
export default function SalesScreen() {
  const t = useT();
  const { data: sales, isPending } = useSales();

  if (isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.color.muted} />
      </View>
    );
  }

  return (
    <LegendList
      data={sales ?? []}
      keyExtractor={(sale) => sale.id}
      estimatedItemSize={ROW_HEIGHT}
      recycleItems
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      ListHeaderComponent={
        <Link href="/sales/new" style={styles.newSale}>
          {t.sales.list.newSale}
        </Link>
      }
      ListEmptyComponent={<Text style={styles.empty}>{t.sales.list.empty}</Text>}
      renderItem={({ item }) => <SaleRow sale={item} t={t} />}
    />
  );
}

function SaleRow({ sale, t }: { sale: SaleListItem; t: Messages }) {
  const each = formatMoney(Math.ceil(sale.amount / sale.installments));

  return (
    <Link href={{ pathname: "/sales/[id]", params: { id: sale.id } }} asChild>
      <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
        <View style={styles.rowTop}>
          <Text style={styles.name} numberOfLines={1}>
            {sale.customerName}
          </Text>
          <Text style={styles.amount}>{formatMoney(sale.amount)}</Text>
        </View>
        <Text style={styles.summary} numberOfLines={1}>
          {t.sales.installmentSummary(sale.installments, each, sale.frequency)}
        </Text>
      </Pressable>
    </Link>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.color.background,
    },
    content: {
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.color.background,
    },
    newSale: {
      marginBottom: theme.spacing.sm,
      fontSize: 17,
      fontWeight: "600",
      color: theme.color.primary,
    },
    empty: {
      paddingVertical: theme.spacing.lg,
      textAlign: "center",
      fontSize: 15,
      color: theme.color.muted,
    },
    row: {
      minHeight: ROW_HEIGHT,
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surface,
    },
    rowPressed: {
      opacity: 0.7,
    },
    rowTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    name: {
      flex: 1,
      fontSize: 17,
      fontWeight: "500",
      color: theme.color.foreground,
    },
    amount: {
      fontSize: 15,
      fontWeight: "600",
      color: theme.color.foreground,
    },
    summary: {
      fontSize: 13,
      color: theme.color.muted,
    },
  }),
);
