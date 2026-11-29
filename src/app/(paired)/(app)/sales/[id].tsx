import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

import { useSale } from "@/features/sales/sales.queries";
import { useT } from "@/shared/i18n";
import { formatDate, formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

/** One loan. TODO: real detail (payments, installments, actions). */
export default function SaleScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: sale, isPending } = useSale(id);

  if (isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.color.muted} />
      </View>
    );
  }

  if (!sale) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{t.sales.detail.notFound}</Text>
      </View>
    );
  }

  const text = t.sales.form;
  const rows: [label: string, value: string][] = [
    [text.customerName, sale.customerName],
    [text.documentNumber, sale.documentNumber],
    [text.amount, formatMoney(sale.amount)],
    [text.installments, String(sale.installments)],
    [text.frequency, t.common.frequency[sale.frequency]],
    // Noon, so the calendar day doesn't shift with the time zone.
    [text.firstPaymentDate, formatDate(new Date(`${sale.firstPaymentDate}T12:00:00`))],
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View style={styles.group}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.muted}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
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
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.md,
      backgroundColor: theme.color.background,
    },
    group: {
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surface,
      paddingHorizontal: theme.spacing.md,
    },
    row: {
      gap: 2,
      paddingVertical: theme.spacing.sm,
    },
    muted: {
      fontSize: 13,
      color: theme.color.muted,
    },
    value: {
      fontSize: 17,
      color: theme.color.foreground,
    },
  }),
);
