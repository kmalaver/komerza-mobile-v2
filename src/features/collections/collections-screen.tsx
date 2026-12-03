import { LegendList } from "@legendapp/list/react-native";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainPageHeader } from "@/components/navigation";
import { EmptyState, Icon, IconButton, SearchInput } from "@/components/ui";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { CollectionCard } from "./collection-card";
import { CollectionFiltersSheet } from "./collection-filters-sheet";
import { activeFilterCount, DEFAULT_COLLECTION_FILTERS, isDefaultCollectionFilters } from "./collections.logic";
import { useCollectionCounts, useCollections } from "./collections.queries";
import type { CollectionFilters } from "./collections.types";

const CARD_HEIGHT = 420;
const SAFE_EDGES = ["top", "left", "right"] as const;

/**
 * Collections tab (Figma "Recaudos", COLL-01..24): the loans to visit in the
 * open cash, with search and a filters sheet. All local: works offline. The
 * list loads in pages; search and filters are DB conditions.
 */
export function CollectionsScreen() {
  const t = useT();
  const text = t.collections.list;
  // Only the debounced search lives here; what's typed stays in `SearchInput`, so typing doesn't re-render the list.
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CollectionFilters>(DEFAULT_COLLECTION_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const collections = useCollections({ search, filters });
  const counts = useCollectionCounts(search, filters.unscheduled);
  const { refreshing, onRefresh } = useRefresh(collections.refetch);

  const visible = collections.data?.pages.flatMap((page) => page.items) ?? [];
  const active = activeFilterCount(filters);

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
            <View style={styles.searchRow}>
              <View style={styles.search}>
                <SearchInput
                  onSearch={setSearch}
                  placeholder={text.search}
                  accessibilityLabel={text.search}
                  returnKeyType="search"
                  trailing={<Icon name="search" size="xs" color="contrast" />}
                />
              </View>
              <IconButton
                icon="filter_alt"
                variant={active > 0 && !isDefaultCollectionFilters(filters) ? "primary" : "outline"}
                accessibilityLabel={active > 0 ? text.filtersActive(active) : text.filters}
                onPress={() => setFiltersOpen(true)}
              />
            </View>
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
      <CollectionFiltersSheet
        visible={filtersOpen}
        filters={filters}
        counts={counts.data}
        onChange={setFilters}
        onClose={() => setFiltersOpen(false)}
      />
    </SafeAreaView>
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
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    search: {
      flex: 1,
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
  }),
);
