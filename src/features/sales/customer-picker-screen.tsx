import { LegendList } from "@legendapp/list/react-native";
import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import {
  Avatar,
  Divider,
  EmptyState,
  Icon,
  SearchInput,
  Shortcut,
  Text,
} from "@/components/ui";
import { useT, type Messages } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { customerCode, matchesCustomer } from "./sales.logic";
import { useCustomers } from "./sales.queries";
import type { SaleCustomer } from "./sales.types";

const ROW_HEIGHT = 112;

/**
 * Who the new loan is for (Figma "Cliente registrado"): register a new client,
 * or search the unit's clients. Local: works offline.
 */
export function CustomerPickerScreen() {
  const t = useT();
  const text = t.sales.customers;
  const customers = useCustomers();
  // Only the debounced search lives here; what's typed stays in `SearchInput`.
  const [search, setSearch] = useState("");

  const all = customers.data ?? [];
  const visible = all.filter((customer) => matchesCustomer(customer, search));

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.shortcuts}>
          <Link href="/customers/new" asChild>
            <Shortcut icon="add" label={text.newCustomer} />
          </Link>
        </View>
        <Text variant="h3" color="default" align="center" role="heading">
          {text.select}
        </Text>
        <SearchInput
          onSearch={setSearch}
          placeholder={text.search}
          accessibilityLabel={text.search}
          returnKeyType="search"
          leading={<Icon name="search" size="xs" color="contrast" />}
        />
      </View>
      <LegendList
        data={customers.isPending || customers.isError ? [] : visible}
        keyExtractor={(customer) => customer.id}
        estimatedItemSize={ROW_HEIGHT}
        recycleItems
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.list}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => <CustomerRow customer={item} t={t} />}
        ListEmptyComponent={
          customers.isPending ? (
            <ActivityIndicator
              color={theme.colors.icon.muted}
              style={styles.loading}
            />
          ) : customers.isError ? (
            <EmptyState
              icon="warning"
              title={text.loadError}
              action={{
                label: t.sales.list.retry,
                onPress: () => customers.refetch(),
              }}
            />
          ) : all.length === 0 ? (
            <EmptyState
              icon="group"
              title={text.empty}
              message={text.emptyHint}
            />
          ) : (
            <EmptyState icon="search" title={text.noResults} />
          )
        }
      />
    </View>
  );
}

/** Top: start the loan. Bottom: the client's details. */
function CustomerRow({ customer, t }: { customer: SaleCustomer; t: Messages }) {
  const name = `${customer.firstName} ${customer.lastName}`.trim() || "-";
  return (
    <View style={styles.card}>
      <Link
        href={{ pathname: "/sales/new", params: { customerId: customer.id } }}
        asChild
      >
        <ChooseCustomer customer={customer} name={name} t={t} />
      </Link>
      <Divider />
      <Link
        href={{ pathname: "/customers/[id]", params: { id: customer.id } }}
        asChild
      >
        <ViewCustomer name={name} t={t} />
      </Link>
    </View>
  );
}

// Own components so `<Link asChild>` hands them `onPress` and they style their
// Pressable themselves: Link's Slot drops a style function or array.

function ChooseCustomer({
  customer,
  name,
  t,
  onPress,
}: {
  customer: SaleCustomer;
  name: string;
  t: Messages;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={t.sales.customers.choose(name)}
      style={({ pressed }) => [styles.main, pressed && styles.pressed]}
    >
      <Avatar name={name} />
      <View style={styles.text}>
        <Text variant="bodyMedium" weight="semibold" numberOfLines={1}>
          {name}
          {customer.alias ? (
            <Text variant="bodyMedium">{` - ${customer.alias}`}</Text>
          ) : null}
        </Text>
        <Text variant="bodySmall" color="muted">
          {t.sales.card.customerId(customerCode(customer))}
        </Text>
      </View>
      <Icon name="chevron_right" size="md" />
    </Pressable>
  );
}

function ViewCustomer({
  name,
  t,
  onPress,
}: {
  name: string;
  t: Messages;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={t.sales.customers.viewInfoOf(name)}
      style={({ pressed }) => [styles.info, pressed && styles.pressed]}
    >
      <Icon name="visibility" size="sm" />
      <Text variant="bodyMedium">{t.sales.customers.viewInfo}</Text>
    </Pressable>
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
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    header: {
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
      paddingBottom: theme.spacing.xs,
    },
    shortcuts: {
      flexDirection: "row",
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
    card: {
      overflow: "hidden",
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.default,
      backgroundColor: theme.colors.surface.white,
      boxShadow: theme.shadows.elevation1,
    },
    main: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.sm2,
    },
    text: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    info: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.sm,
    },
    pressed: {
      backgroundColor: theme.colors.state.press,
    },
  }),
);
