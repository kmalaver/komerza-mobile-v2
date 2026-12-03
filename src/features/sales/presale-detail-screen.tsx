import { Link, router } from "expo-router";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { ActionBar, ActionBarLink, Button, Card, DataRow, DataText, EmptyState, PhotoStrip, SellCardHeader, Tag, Text } from "@/components/ui";
import { useT } from "@/shared/i18n";
import { formatDateTime, formatMoney, formatNumber } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { reviewStatusTag } from "./sale-look";
import { customerCode, installmentValue } from "./sales.logic";
import { usePresale } from "./sales.queries";

/**
 * One loan application, read-only: the device can't change it once sent. Shows
 * the verdict and, once approved and synced, a link to the loan it became.
 */
export function PresaleDetailScreen({ id }: { id: string }) {
  const t = useT();
  const text = t.sales.presales;
  const card = t.sales.card;
  const presale = usePresale(id);
  const { refreshing, onRefresh } = useRefresh(presale.refetch);

  if (presale.isPending) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }
  if (presale.isError || presale.data === null) {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState
          icon={presale.isError ? "warning" : undefined}
          title={presale.isError ? text.loadError : text.notFound}
          action={{ label: t.sales.detail.back, onPress: () => router.back() }}
        />
      </View>
    );
  }

  const application = presale.data;
  const customer = application.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "-";

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.icon.muted} />}
      >
        <Card style={styles.card}>
          <SellCardHeader
            name={name}
            alias={customer?.alias}
            subtitle={customer ? card.customerId(customerCode(customer)) : undefined}
            avatar
          />
          <View style={styles.pair}>
            <DataText label={text.status} style={styles.half}>
              <Tag {...reviewStatusTag(application.status, t)} />
            </DataText>
            <DataText label={t.sales.detail.createdAt} value={application.createdAt ? formatDateTime(new Date(application.createdAt)) : "-"} style={styles.half} />
          </View>
          {application.status === "rejected" && <DataText label={text.rejectReason} value={application.rejectReason || "-"} />}
        </Card>
        <Card style={styles.card}>
          <DataRow icon="local_atm" label={text.amount} value={formatMoney(application.amount)} />
          <DataRow icon="local_atm" label={text.total} value={formatMoney(application.total)} />
          <DataRow icon="calendar_clock" label={card.frequency} value={t.common.frequency[application.frequency]} />
          <DataRow icon="event_note" label={card.installments} value={String(application.installments)} />
          <DataRow
            icon="attach_money"
            label={card.installmentValue}
            value={formatMoney(installmentValue(application.total, application.installments))}
          />
          <DataRow icon="finance_mode" label={card.interest} value={`${formatNumber(application.interestRate, 1)}%`} />
          <DataText label={t.sales.form.comments} value={application.comments || "-"} />
          <DataText label={t.sales.detail.photos}>
            {application.files.length > 0 ? (
              <PhotoStrip uris={application.files.map((file) => file.uri)} />
            ) : (
              <Text variant="bodyLarge" weight="semibold">
                {t.sales.detail.noPhotos}
              </Text>
            )}
          </DataText>
        </Card>
      </ScrollView>
      <ActionBar tone="light">
        {application.saleId !== null && (
          <Link href={{ pathname: "/sales/[id]", params: { id: application.saleId } }} asChild>
            <Button label={text.viewSale} icon="visibility" fullWidth />
          </Link>
        )}
        <ActionBarLink label={t.sales.detail.back} tone="light" onPress={() => router.back()} />
      </ActionBar>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    center: {
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.md,
    },
    content: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    card: {
      gap: theme.spacing.md,
    },
    pair: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
    half: {
      flex: 1,
    },
  }),
);
