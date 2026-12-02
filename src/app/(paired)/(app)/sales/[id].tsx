import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { Card } from "@/components/ui/card";
import { Divider } from "@/components/ui/divider";
import { Text } from "@/components/ui/text";
import { useSale } from "@/features/sales/sales.queries";
import { useT } from "@/shared/i18n";
import { formatDate, formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

/** One loan. TODO: real detail (payments, installments, actions). */
export default function SaleScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: sale, isPending, refetch } = useSale(id);
  const { refreshing, onRefresh } = useRefresh(refetch);

  if (isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }

  if (!sale) {
    return (
      <View style={styles.center}>
        <Text color="muted">{t.sales.detail.notFound}</Text>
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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.icon.muted} />}
    >
      <Card>
        {rows.map(([label, value], index) => (
          <View key={label}>
            {index > 0 && <Divider />}
            <View style={styles.row}>
              <Text variant="bodySmall" color="muted">
                {label}
              </Text>
              <Text variant="bodyLarge">{value}</Text>
            </View>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    content: {
      padding: theme.spacing.md,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.md,
      backgroundColor: theme.colors.surface.default,
    },
    row: {
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
    },
  }),
);
