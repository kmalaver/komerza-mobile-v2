import { LegendList } from "@legendapp/list/react-native";
import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainPageHeader } from "@/components/navigation";
import {
  EmptyState,
  Icon,
  Input,
  MovementCard,
  Shortcut,
  Tabs,
  Text,
} from "@/components/ui";
import { useT, type Messages } from "@/shared/i18n";
import { formatDate, formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { CATEGORY_LOOK } from "./movement-look";
import { filterMovements } from "./operations.logic";
import { useMovements } from "./operations.queries";
import type { MovementListItem } from "./operations.repository";
import { MOVEMENT_CATEGORIES, type MovementCategory } from "./operations.types";

type Filter = MovementCategory | "all";

const ROW_HEIGHT = 72;
const SAFE_EDGES = ["top", "left", "right"] as const;

/**
 * Operations tab (Figma "Operaciones/Dashboard"): the three ways to add a
 * movement, and the open cash's movements with search and
 * category tabs. All local: works offline.
 */
export function OperationsScreen() {
  const t = useT();
  const text = t.operations;
  const movements = useMovements();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const { refreshing, onRefresh } = useRefresh(movements.refetch);

  const visible = filterMovements(movements.data ?? [], {
    search,
    category: filter,
    categoryLabel: (category) => text.category[category],
  });
  // Built in render so labels follow the app language.
  const tabs = [
    { id: "all" as const, label: text.tabs.all },
    ...MOVEMENT_CATEGORIES.map((id) => ({ id, label: text.tabs[id] })),
  ];

  return (
    <SafeAreaView style={styles.screen} edges={SAFE_EDGES}>
      <LegendList
        data={movements.isPending || movements.isError ? [] : visible}
        keyExtractor={(movement) => movement.id}
        estimatedItemSize={ROW_HEIGHT}
        recycleItems
        refreshing={refreshing}
        onRefresh={onRefresh}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.list}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.inset}>
              <MainPageHeader title={t.nav.tabs.operations} />
            </View>
            <View style={[styles.shortcuts, styles.inset]}>
              {MOVEMENT_CATEGORIES.map((category) => (
                <Link
                  key={category}
                  href={{ pathname: "/operations/new", params: { category } }}
                  asChild
                >
                  <Shortcut
                    icon={CATEGORY_LOOK[category].icon}
                    label={text.category[category]}
                    accessibilityHint={t.nav.titles.newMovement[category]}
                  />
                </Link>
              ))}
            </View>
            <View style={styles.recentTop}>
              <Text variant="h3" color="default" role="heading">
                {text.recentActivity}
              </Text>
              <Input
                value={search}
                onChangeText={setSearch}
                placeholder={text.search}
                accessibilityLabel={text.search}
                returnKeyType="search"
                trailing={<Icon name="search" size="xs" color="contrast" />}
              />
              <Tabs items={tabs} value={filter} onValueChange={setFilter} />
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.recentRow}>
            <MovementRow movement={item} t={t} />
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.recentRow}>
            {movements.isPending ? (
              <ActivityIndicator
                color={theme.colors.icon.muted}
                style={styles.loading}
              />
            ) : movements.isError ? (
              <EmptyState
                icon="warning"
                title={text.loadError}
                action={{
                  label: text.retry,
                  onPress: () => movements.refetch(),
                }}
              />
            ) : (movements.data ?? []).length === 0 ? (
              <EmptyState title={text.empty} message={text.emptyHint} />
            ) : (
              <EmptyState icon="search" title={text.noResults} />
            )}
          </View>
        }
        ListFooterComponent={<View style={styles.recentBottom} />}
      />
    </SafeAreaView>
  );
}

function MovementRow({
  movement,
  t,
}: {
  movement: MovementListItem;
  t: Messages;
}) {
  const category = t.operations.category[movement.category];
  const amount = formatMoney(movement.amount);
  return (
    <Link
      href={{ pathname: "/operations/[id]", params: { id: movement.id } }}
      asChild
    >
      <MovementCard
        {...CATEGORY_LOOK[movement.category]}
        title={category}
        subtitle={movement.movementTypeName ?? undefined}
        amount={amount}
        date={formatDate(new Date(movement.createdAt))}
        accessibilityLabel={t.operations.view(
          `${category} ${movement.movementTypeName ?? ""} ${amount}`,
        )}
      />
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
    // No horizontal padding: the activity card spans the full width.
    content: {
      paddingBottom: theme.spacing.md,
    },
    header: {
      gap: theme.spacing.md,
    },
    inset: {
      paddingHorizontal: theme.spacing.md,
    },
    shortcuts: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
    // The "recent activity" card is split in three so its rows can be list items.
    recentTop: {
      gap: theme.spacing.md,
      marginTop: theme.spacing.md,
      padding: theme.spacing.md,
      borderTopLeftRadius: theme.radius.md,
      borderTopRightRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.glass,
    },
    recentRow: {
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      backgroundColor: theme.colors.surface.glass,
    },
    recentBottom: {
      height: theme.spacing.sm,
      borderBottomLeftRadius: theme.radius.md,
      borderBottomRightRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.glass,
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
  }),
);
