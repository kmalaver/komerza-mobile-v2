import { LegendList } from "@legendapp/list/react-native";
import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { DataRow, EmptyState, Icon, Input, SellCard } from "@/components/ui";
import { useT, type Messages } from "@/shared/i18n";
import { formatMoney, formatNumber } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

import { reviewStatusTag } from "./sale-look";
import { customerCode, installmentValue, matchesCustomer } from "./sales.logic";
import { usePresales } from "./sales.queries";
import type { Presale } from "./sales.types";

const CARD_HEIGHT = 240;

/**
 * Loan applications of the cash (Pendientes de aprobación → Pre ventas). The
 * office's verdict arrives by sync, so the status updates on its own.
 */
export function PresaleList() {
  const t = useT();
  const text = t.sales.presales;
  const presales = usePresales();
  const [search, setSearch] = useState("");

  const all = presales.data ?? [];
  const visible = all.filter((presale) => matchesCustomer(presale.customer, search));

  return (
    <LegendList
      data={presales.isPending || presales.isError ? [] : visible}
      keyExtractor={(presale) => presale.id}
      estimatedItemSize={CARD_HEIGHT}
      recycleItems
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      style={styles.list}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.header}>
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder={t.sales.list.search}
            accessibilityLabel={t.sales.list.search}
            returnKeyType="search"
            trailing={<Icon name="search" size="xs" color="contrast" />}
          />
        </View>
      }
      renderItem={({ item }) => <PresaleCard presale={item} t={t} />}
      ListEmptyComponent={
        presales.isPending ? (
          <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />
        ) : presales.isError ? (
          <EmptyState icon="warning" title={text.loadError} action={{ label: t.sales.list.retry, onPress: () => presales.refetch() }} />
        ) : all.length === 0 ? (
          <EmptyState icon="history_toggle_off" title={text.empty} message={text.emptyHint} />
        ) : (
          <EmptyState icon="search" title={text.noResults} />
        )
      }
    />
  );
}

function PresaleCard({ presale, t }: { presale: Presale; t: Messages }) {
  const text = t.sales.card;
  const customer = presale.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "-";
  return (
    <Link href={{ pathname: "/presales/[id]", params: { id: presale.id } }} asChild>
      <SellCard
        name={name}
        alias={customer?.alias}
        subtitle={customer ? text.customerId(customerCode(customer)) : undefined}
        tag={reviewStatusTag(presale.status, t)}
        accessibilityLabel={t.sales.presales.view(name)}
      >
        <DataRow icon="finance_mode" label={text.interest} value={`${formatNumber(presale.interestRate, 1)}%`} />
        <DataRow icon="attach_money" label={text.installmentValue} value={formatMoney(installmentValue(presale.total, presale.installments))} />
        <DataRow icon="calendar_clock" label={text.frequency} value={t.common.frequency[presale.frequency]} />
        <DataRow icon="event_note" label={text.installments} value={String(presale.installments)} />
        <DataRow strong label={text.amount} value={formatMoney(presale.amount)} />
      </SellCard>
    </Link>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    list: {
      flex: 1,
    },
    content: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
    header: {
      paddingBottom: theme.spacing.sm,
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
  }),
);
