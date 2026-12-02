import { LegendList } from "@legendapp/list/react-native";
import { Link } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainPageHeader } from "@/components/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { useSales } from "@/features/sales/sales.queries";
import type { SaleListItem } from "@/features/sales/sales.types";
import { useT, type Messages } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

const ROW_HEIGHT = 80;
const SAFE_EDGES = ["top", "left", "right"] as const;

/** Loans of the unit, newest first. Reads local data: works offline. */
export default function SalesScreen() {
  const t = useT();
  const { data: sales, isPending, refetch } = useSales();
  const { refreshing, onRefresh } = useRefresh(refetch);

  return (
    <SafeAreaView style={styles.screen} edges={SAFE_EDGES}>
      {isPending ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.icon.muted} />
        </View>
      ) : (
        <LegendList
          data={sales ?? []}
          keyExtractor={(sale) => sale.id}
          estimatedItemSize={ROW_HEIGHT}
          recycleItems
          refreshing={refreshing}
          onRefresh={onRefresh}
          style={styles.list}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View style={styles.header}>
              <MainPageHeader title={t.nav.tabs.sales} />
              <Link href="/sales/new" asChild>
                <Button label={t.sales.list.newSale} icon="add" />
              </Link>
            </View>
          }
          ListEmptyComponent={
            <Text color="muted" align="center" style={styles.empty}>
              {t.sales.list.empty}
            </Text>
          }
          renderItem={({ item }) => <SaleRow sale={item} t={t} />}
        />
      )}
    </SafeAreaView>
  );
}

function SaleRow({ sale, t }: { sale: SaleListItem; t: Messages }) {
  const each = formatMoney(Math.ceil(sale.amount / sale.installments));

  return (
    <Link href={{ pathname: "/sales/[id]", params: { id: sale.id } }} asChild>
      <Card style={styles.row}>
        <View style={styles.rowTop}>
          <Text variant="bodyLarge" weight="bold" numberOfLines={1} style={styles.name}>
            {sale.customerName}
          </Text>
          <Text variant="bodyLarge" weight="bold" color="success">
            {formatMoney(sale.amount)}
          </Text>
        </View>
        <Text color="muted" numberOfLines={1}>
          {t.sales.installmentSummary(sale.installments, each, sale.frequency)}
        </Text>
      </Card>
    </Link>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    list: {
      flex: 1,
    },
    content: {
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    header: {
      gap: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    empty: {
      paddingVertical: theme.spacing.lg,
    },
    row: {
      minHeight: ROW_HEIGHT,
      justifyContent: "center",
      gap: theme.spacing.xs,
    },
    rowTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    name: {
      flex: 1,
    },
  }),
);
