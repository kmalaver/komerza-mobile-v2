import { LegendList } from "@legendapp/list/react-native";
import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainPageHeader } from "@/components/navigation";
import { Chip, EmptyState, Icon, SearchInput, Shortcut } from "@/components/ui";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { SaleCard } from "./sale-card";
import { DEFAULT_SALE_FILTERS, isDefaultFilters } from "./sales.logic";
import { useSaleCounts, useSales } from "./sales.queries";
import type { PaymentFilter, SaleCounts, SaleFilters, ScopeFilter } from "./sales.types";

const CARD_HEIGHT = 380;
const SAFE_EDGES = ["top", "left", "right"] as const;

/**
 * Loans tab (Figma "Ventas/"): new loan, and the loans made or paid off in
 * the open cash (SALE-01..14). Search and chips
 * are DB conditions and the list loads in pages. All local: works offline.
 */
export function SalesScreen() {
  const t = useT();
  const text = t.sales.list;
  // Only the debounced search lives here; what's typed stays in `SearchInput`, so typing doesn't re-render the list.
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<SaleFilters>(DEFAULT_SALE_FILTERS);
  const sales = useSales({ search, filters });
  const counts = useSaleCounts();
  const { refreshing, onRefresh } = useRefresh(sales.refetch);

  const visible = sales.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <SafeAreaView style={styles.screen} edges={SAFE_EDGES}>
      <LegendList
        data={sales.isPending || sales.isError ? [] : visible}
        keyExtractor={(sale) => sale.id}
        estimatedItemSize={CARD_HEIGHT}
        recycleItems
        onEndReached={() => {
          if (sales.hasNextPage && !sales.isFetchingNextPage) void sales.fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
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
            <SearchInput
              onSearch={setSearch}
              placeholder={text.search}
              accessibilityLabel={text.search}
              returnKeyType="search"
              trailing={<Icon name="search" size="xs" color="contrast" />}
            />
            <FilterChips filters={filters} counts={counts.data} onChange={setFilters} />
          </View>
        }
        renderItem={({ item }) => <SaleCard sale={item} t={t} />}
        ListEmptyComponent={
          sales.isPending ? (
            <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />
          ) : sales.isError ? (
            <EmptyState icon="warning" title={text.loadError} action={{ label: text.retry, onPress: () => sales.refetch() }} />
          ) : search === "" && isDefaultFilters(filters) ? (
            <EmptyState title={text.empty} message={text.emptyHint} />
          ) : (
            <EmptyState icon="search" title={text.noResults} />
          )
        }
        ListFooterComponent={
          sales.isFetchingNextPage ? <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} /> : null
        }
      />
    </SafeAreaView>
  );
}

const SCOPES: ScopeFilter[] = ["today", "finished"];
const PAYMENTS: PaymentFilter[] = ["withPayment", "withoutPayment"];

/** SALE-07..11: scope chips, a divider, payment chips. Each group takes one chip at most; tapping the picked one clears it. */
function FilterChips({
  filters,
  counts,
  onChange,
}: {
  filters: SaleFilters;
  counts: SaleCounts | undefined;
  onChange: (filters: SaleFilters) => void;
}) {
  const text = useT().sales.filters;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chips}
    >
      {SCOPES.map((scope) => (
        <Chip
          key={scope}
          label={text[scope]}
          count={counts?.[scope]}
          selected={filters.scope === scope}
          onSelectedChange={(on) => onChange({ ...filters, scope: on ? scope : null })}
        />
      ))}
      <View style={styles.separator} />
      {PAYMENTS.map((payment) => (
        <Chip
          key={payment}
          label={text[payment]}
          count={counts?.[payment]}
          selected={filters.payment === payment}
          onSelectedChange={(on) => onChange({ ...filters, payment: on ? payment : null })}
        />
      ))}
    </ScrollView>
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
    loading: {
      paddingVertical: theme.spacing.xl,
    },
    chips: {
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    separator: {
      alignSelf: "stretch",
      width: theme.sizes.border.thin,
      backgroundColor: theme.colors.border.default,
    },
  }),
);
