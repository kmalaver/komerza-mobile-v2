import { LegendList } from "@legendapp/list/react-native";
import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainPageHeader } from "@/components/navigation";
import { Button, Chip, EmptyState, Icon, IconButton, Input, Shortcut, Text } from "@/components/ui";
import { Sheet } from "@/components/ui/sheet";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { SaleCard } from "./sale-card";
import {
  DEFAULT_SALE_FILTERS,
  filterCounts,
  filterSales,
  type PaymentFilter,
  type SaleFilters,
  type ScopeFilter,
} from "./sales.logic";
import { useSales } from "./sales.queries";

const CARD_HEIGHT = 380;
const SAFE_EDGES = ["top", "left", "right"] as const;

/**
 * Loans tab (Figma "Ventas/"): new loan, and the loans made or paid off in
 * the open cash with search and filters (SALE-01..14). All local: works
 * offline.
 */
export function SalesScreen() {
  const t = useT();
  const text = t.sales.list;
  const sales = useSales();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<SaleFilters>(DEFAULT_SALE_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { refreshing, onRefresh } = useRefresh(sales.refetch);

  const all = sales.data ?? [];
  const visible = filterSales(all, search, filters);
  const activeFilters = filters.scopes.length + filters.payments.length;

  return (
    <SafeAreaView style={styles.screen} edges={SAFE_EDGES}>
      <LegendList
        data={sales.isPending || sales.isError ? [] : visible}
        keyExtractor={(sale) => sale.id}
        estimatedItemSize={CARD_HEIGHT}
        recycleItems
        refreshing={refreshing}
        onRefresh={onRefresh}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.list}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <MainPageHeader title={t.nav.tabs.sales} />
            <View style={styles.shortcuts}>
              <Link href="/sales/select-customer" asChild>
                <Shortcut icon="local_atm" label={text.newSale} />
              </Link>
            </View>
            <View style={styles.searchRow}>
              <View style={styles.search}>
                <Input
                  value={search}
                  onChangeText={setSearch}
                  placeholder={text.search}
                  accessibilityLabel={text.search}
                  returnKeyType="search"
                  trailing={<Icon name="search" size="xs" color="contrast" />}
                />
              </View>
              <IconButton
                icon="filter_alt"
                accessibilityLabel={activeFilters > 0 ? text.filtersActive(activeFilters) : text.filters}
                showDot={activeFilters > 0}
                onPress={() => setFiltersOpen(true)}
              />
            </View>
          </View>
        }
        renderItem={({ item }) => <SaleCard sale={item} t={t} />}
        ListEmptyComponent={
          sales.isPending ? (
            <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />
          ) : sales.isError ? (
            <EmptyState icon="warning" title={text.loadError} action={{ label: text.retry, onPress: () => sales.refetch() }} />
          ) : all.length === 0 ? (
            <EmptyState title={text.empty} message={text.emptyHint} />
          ) : (
            <EmptyState icon="search" title={text.noResults} />
          )
        }
      />
      <Sheet isPresented={filtersOpen} onDismiss={() => setFiltersOpen(false)} title={t.sales.filters.title}>
        <FilterOptions
          filters={filters}
          counts={filterCounts(all, search)}
          onChange={setFilters}
          onDone={() => setFiltersOpen(false)}
        />
      </Sheet>
    </SafeAreaView>
  );
}

/** SALE-07..11: two groups of toggles; each chip only changes its own group. */
function FilterOptions({
  filters,
  counts,
  onChange,
  onDone,
}: {
  filters: SaleFilters;
  counts: ReturnType<typeof filterCounts>;
  onChange: (filters: SaleFilters) => void;
  onDone: () => void;
}) {
  const text = useT().sales.filters;
  const toggle = <T extends string>(list: T[], item: T, on: boolean) =>
    on ? [...list, item] : list.filter((value) => value !== item);
  const scopes: ScopeFilter[] = ["today", "finished"];
  const payments: PaymentFilter[] = ["withPayment", "withoutPayment"];

  return (
    <View style={styles.filters}>
      <View style={styles.group}>
        <Text variant="bodyMedium" weight="semibold">
          {text.scope}
        </Text>
        <View style={styles.chips}>
          {scopes.map((scope) => (
            <Chip
              key={scope}
              label={text[scope]}
              count={counts[scope]}
              selected={filters.scopes.includes(scope)}
              onSelectedChange={(on) => onChange({ ...filters, scopes: toggle(filters.scopes, scope, on) })}
            />
          ))}
        </View>
      </View>
      <View style={styles.group}>
        <Text variant="bodyMedium" weight="semibold">
          {text.payments}
        </Text>
        <View style={styles.chips}>
          {payments.map((payment) => (
            <Chip
              key={payment}
              label={text[payment]}
              count={counts[payment]}
              selected={filters.payments.includes(payment)}
              onSelectedChange={(on) => onChange({ ...filters, payments: toggle(filters.payments, payment, on) })}
            />
          ))}
        </View>
      </View>
      <Button label={text.done} fullWidth onPress={onDone} />
      <Button
        label={text.clear}
        variant="secondary"
        fullWidth
        disabled={filters.scopes.length + filters.payments.length === 0}
        onPress={() => onChange({ scopes: [], payments: [] })}
      />
    </View>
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
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.md,
    },
    header: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
    },
    shortcuts: {
      flexDirection: "row",
    },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm2,
    },
    search: {
      flex: 1,
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
    filters: {
      gap: theme.spacing.lg,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.lg,
    },
    group: {
      gap: theme.spacing.sm2,
    },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
  }),
);
