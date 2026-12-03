import { LegendList } from "@legendapp/list/react-native";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainPageHeader } from "@/components/navigation";
import { Chip, EmptyState, Icon, SearchInput } from "@/components/ui";
import { PAYMENT_FREQUENCIES } from "@/features/sales/sales.types";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { CollectionCard } from "./collection-card";
import { DEFAULT_COLLECTION_FILTERS, isDefaultCollectionFilters, toggle } from "./collections.logic";
import { useCollectionCounts, useCollections } from "./collections.queries";
import { COLLECTION_STATUSES, type CollectionCounts, type CollectionFilters } from "./collections.types";

const CARD_HEIGHT = 420;
const SAFE_EDGES = ["top", "left", "right"] as const;

/**
 * Collections tab (Figma "Recaudos", COLL-01..24): the loans to visit in the
 * open cash, with search and filter chips. All local: works offline. The
 * list loads in pages; search and filters are DB conditions.
 */
export function CollectionsScreen() {
  const t = useT();
  const text = t.collections.list;
  // Only the debounced search lives here; what's typed stays in `SearchInput`, so typing doesn't re-render the list.
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CollectionFilters>(DEFAULT_COLLECTION_FILTERS);
  const collections = useCollections({ search, filters });
  const counts = useCollectionCounts(search, filters.unscheduled);
  const { refreshing, onRefresh } = useRefresh(collections.refetch);

  const visible = collections.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <SafeAreaView style={styles.screen} edges={SAFE_EDGES}>
      <LegendList
        data={collections.isPending || collections.isError ? [] : visible}
        keyExtractor={(item) => item.id}
        estimatedItemSize={CARD_HEIGHT}
        recycleItems
        onEndReached={() => {
          if (collections.hasNextPage && !collections.isFetchingNextPage) void collections.fetchNextPage();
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
            <MainPageHeader title={t.nav.tabs.collections} />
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
        renderItem={({ item }) => <CollectionCard item={item} t={t} />}
        ListEmptyComponent={
          collections.isPending ? (
            <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />
          ) : collections.isError ? (
            <EmptyState icon="warning" title={text.loadError} action={{ label: text.retry, onPress: () => collections.refetch() }} />
          ) : search === "" && isDefaultCollectionFilters(filters) ? (
            <EmptyState title={text.empty} message={text.emptyHint} />
          ) : (
            <EmptyState icon="search" title={text.noResults} />
          )
        }
        ListFooterComponent={
          collections.isFetchingNextPage ? <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} /> : null
        }
      />
    </SafeAreaView>
  );
}

/**
 * COLL-13..19: status, frequency and "No programados" in one rail, a divider between groups. Within a
 * group the picks add up (COLL-13), and each tap applies at once. Counts follow the search.
 */
function FilterChips({
  filters,
  counts,
  onChange,
}: {
  filters: CollectionFilters;
  counts: CollectionCounts | undefined;
  onChange: (filters: CollectionFilters) => void;
}) {
  const t = useT();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chips}
    >
      {COLLECTION_STATUSES.map((status) => (
        <Chip
          key={status}
          label={t.collections.statusFilters[status]}
          count={counts?.statuses[status]}
          selected={filters.statuses.includes(status)}
          onSelectedChange={() => onChange({ ...filters, statuses: toggle(filters.statuses, status) })}
        />
      ))}
      <View style={styles.separator} />
      {PAYMENT_FREQUENCIES.map((frequency) => (
        <Chip
          key={frequency}
          label={t.common.frequency[frequency]}
          count={counts?.frequencies[frequency]}
          selected={filters.frequencies.includes(frequency)}
          onSelectedChange={() => onChange({ ...filters, frequencies: toggle(filters.frequencies, frequency) })}
        />
      ))}
      <View style={styles.separator} />
      <Chip
        label={t.collections.filters.unscheduled}
        count={counts?.unscheduled}
        selected={filters.unscheduled}
        onSelectedChange={(unscheduled) => onChange({ ...filters, unscheduled })}
      />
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
    chips: {
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    separator: {
      alignSelf: "stretch",
      width: theme.sizes.border.thin,
      backgroundColor: theme.colors.border.default,
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
  }),
);
