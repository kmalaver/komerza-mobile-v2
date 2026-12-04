import { LegendList } from "@legendapp/list/react-native";
import { Link, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import {
  ActionBar,
  Button,
  Card,
  DataRow,
  DataText,
  Divider,
  EmptyState,
  IconState,
  MovementCard,
  PhotoStrip,
  ProgressBar,
  SellCardHeader,
  Tabs,
  Text,
} from "@/components/ui";
import { useT, type Messages } from "@/shared/i18n";
import { formatDateTime, formatMoney, formatNumber } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { SEMAPHORE_LOOK, saleStatusTag } from "./sale-look";
import { customerCode, installmentValue, lateInstallments, pendingInstallments } from "./sales.logic";
import { useSaleOrHistory, useSalesUnit } from "./sales.queries";
import type { HistoryEntry, Sale } from "./sales.types";

type Section = "details" | "history";

const ROW_HEIGHT = 72;

/**
 * One loan (Figma "Detalle de la venta"): its client, the details with the
 * paid progress and semaphore, and the payment history (SALE-68..84).
 * The client and tabs stay fixed; each tab scrolls its own content.
 */
export function SaleDetailScreen({ id }: { id: string }) {
  const t = useT();
  const text = t.sales.detail;
  // the device's loan, or the server's history once the device no longer has it
  const sale = useSaleOrHistory(id);
  const unit = useSalesUnit();
  const [section, setSection] = useState<Section>("details");
  const { refreshing, onRefresh } = useRefresh(sale.refetch);

  if (sale.state === "loading") {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }
  if (sale.state === "error") {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState
          icon="warning"
          title={t.sales.list.loadError}
          action={{ label: t.sales.list.retry, onPress: () => sale.refetch() }}
        />
      </View>
    );
  }
  if (sale.state === "offline") {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState
          icon="cloud_off"
          title={text.needsConnection}
          message={text.needsConnectionHint}
          action={{ label: text.retry, onPress: () => sale.refetch() }}
        />
      </View>
    );
  }
  if (sale.state === "notFound") {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState title={text.notFound} message={text.notFoundHint} action={{ label: text.back, onPress: () => router.back() }} />
      </View>
    );
  }

  const loan = sale.sale;
  const tabs = [
    { id: "details" as const, label: text.tabs.details },
    { id: "history" as const, label: text.tabs.history },
  ];
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.icon.muted} />;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <CustomerCard sale={loan} canEdit={unit.data?.canEditCustomer ?? false} t={t} />
        <Tabs items={tabs} value={section} onValueChange={setSection} />
      </View>
      {section === "details" ? (
        <ScrollView style={styles.body} contentContainerStyle={styles.content} refreshControl={refreshControl}>
          <Details sale={loan} t={t} />
        </ScrollView>
      ) : (
        <LegendList
          data={loan.history}
          keyExtractor={(entry) => entry.id}
          estimatedItemSize={ROW_HEIGHT}
          refreshControl={refreshControl}
          style={styles.body}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={Separator}
          renderItem={({ item }) => <HistoryRow entry={item} t={t} />}
          ListEmptyComponent={<EmptyState icon="history_toggle_off" title={t.sales.history.empty} />}
        />
      )}
      <ActionBar tone="light">
        {/* SALE-83. A loan from the server's history is read only. */}
        {!loan.remote && (
          <Link href={{ pathname: "/collections/pay", params: { saleId: loan.id } }} asChild>
            <Button label={text.pay} icon="attach_money" fullWidth />
          </Link>
        )}
        {loan.editable && (
          <Link href={{ pathname: "/sales/[id]/edit", params: { id: loan.id } }} asChild>
            <Button label={text.edit} icon="edit" variant="secondary" fullWidth />
          </Link>
        )}
        {/* SALE-82: once it's no longer active (paid off or voided). */}
        {(loan.status === "paidOff" || loan.status === "void") && loan.customerId !== null && (
          <Link href={{ pathname: "/sales/new", params: { customerId: loan.customerId } }} asChild>
            <Button label={text.renew} icon="autorenew" variant="secondary" fullWidth />
          </Link>
        )}
      </ActionBar>
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

/** SALE-84: who the loan is for; "Editar" only when the unit lets the device edit clients. */
function CustomerCard({ sale, canEdit, t }: { sale: Sale; canEdit: boolean; t: Messages }) {
  const text = t.sales.detail;
  const customer = sale.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "-";
  const content = (
    <>
      <SellCardHeader
        name={name}
        alias={customer?.alias}
        subtitle={customer ? t.sales.card.customerId(customerCode(customer)) : undefined}
        tag={saleStatusTag(sale.status, t)}
        avatar
      />
      <DataRow icon="article_person" label={text.documentNumber} value={customer?.documentNumber || "-"} />
      <DataRow icon="price_change" label={text.saleId} value={sale.consecutive === null ? "-" : String(sale.consecutive)} />
    </>
  );

  if (customer === null) return <Card style={styles.card}>{content}</Card>;

  return (
    <Link href={{ pathname: "/customers/[id]", params: { id: customer.id } }} asChild>
      <Card style={styles.card} accessibilityLabel={name}>
        {content}
        {/* Hidden, not disabled: a disabled button lets the tap through to the card. */}
        {canEdit && (
          <Link href={{ pathname: "/customers/[id]/edit", params: { id: customer.id } }} asChild>
            <Button label={text.editCustomer} icon="edit" variant="secondary" fullWidth />
          </Link>
        )}
      </Card>
    </Link>
  );
}

function Details({ sale, t }: { sale: Sale; t: Messages }) {
  const text = t.sales.detail;
  // SALE-68/69: never below zero, never over 100 %.
  const balance = Math.max(sale.total - sale.paid, 0);
  const ratio = sale.total > 0 ? sale.paid / sale.total : 0;
  const semaphore = sale.semaphore;
  const pending = pendingInstallments(sale.total, sale.paid, sale.installments);

  return (
    <Card style={styles.card}>
      <View style={styles.pair}>
        <DataText label={text.createdAt} value={sale.createdAt ? formatDateTime(new Date(sale.createdAt)) : "-"} style={styles.half} />
        <DataText
          label={text.lastPayment}
          value={sale.lastPaymentDate ? formatDateTime(new Date(sale.lastPaymentDate)) : "--"}
          style={styles.half}
        />
      </View>
      <View style={styles.progress}>
        <Text variant="label" weight="bold">
          {formatMoney(balance)}
        </Text>
        <ProgressBar value={ratio} accessibilityLabel={text.progress(`${formatNumber(Math.min(100, ratio * 100), 0)}%`)} />
        <View style={styles.progressLabels}>
          <View>
            <Text variant="bodySmall" weight="semibold">
              {formatMoney(sale.paid)}
            </Text>
            <Text variant="bodySmall" color="muted">
              {text.paid}
            </Text>
          </View>
          <View style={styles.end}>
            <Text variant="bodySmall" weight="semibold">
              {formatMoney(sale.total)}
            </Text>
            <Text variant="bodySmall" color="muted">
              {text.total}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.rows}>
        <DataRow icon="local_atm" label={text.disbursed} value={formatMoney(sale.amount)} />
        <DataRow icon="local_atm" label={text.totalWithInterest} value={formatMoney(sale.total)} />
      </View>
      <Divider />
      <View style={styles.rows}>
        <DataRow icon="calendar_clock" label={text.frequency} value={t.common.frequency[sale.frequency]} />
        <DataRow icon="event_note" label={text.installments} value={String(sale.installments)} />
        <DataRow icon="event_upcoming" label={text.pendingInstallments} value={`${formatNumber(pending)} / ${sale.installments}`} />
        <DataRow icon="attach_money" label={text.installmentValue} value={formatMoney(installmentValue(sale.total, sale.installments))} />
        <DataRow icon="finance_mode" label={text.interest} value={`${formatNumber(sale.interestRate, 1)}%`} />
        <DataRow
          leading={
            semaphore ? (
              <IconState size="sm" {...SEMAPHORE_LOOK[semaphore.status]} accessibilityLabel={t.sales.semaphore[semaphore.status]} />
            ) : (
              <IconState size="sm" icon="calendar_today" />
            )
          }
          label={semaphore ? `${text.lateInstallments} · ${t.sales.semaphore[semaphore.status]}` : text.lateInstallments}
          value={String(lateInstallments(semaphore))}
        />
      </View>
      <Divider />
      <DataText label={text.photos}>
        {sale.files.length > 0 ? (
          <PhotoStrip uris={sale.files.map((file) => file.uri)} />
        ) : (
          <Text variant="bodyLarge" weight="semibold">
            {text.noPhotos}
          </Text>
        )}
      </DataText>
    </Card>
  );
}

/** SALE-77..80: a payment (with what was left after it) or a missed payment (reason, comments). */
function HistoryRow({ entry, t }: { entry: HistoryEntry; t: Messages }) {
  const text = t.sales.history;
  const [expanded, setExpanded] = useState(false);
  const toggle = () => setExpanded((current) => !current);
  const date = entry.date ? formatDateTime(new Date(entry.date)) : "-";

  if (entry.kind === "payment") {
    const title = entry.initial ? text.initialPayment : text.payment;
    return (
      <MovementCard
        icon="attach_money"
        tone="success"
        title={title}
        subtitle={date}
        amount={formatMoney(entry.amount)}
        expanded={expanded}
        onPress={toggle}
        accessibilityLabel={text.expand(`${title} ${formatMoney(entry.amount)}, ${date}`)}
        details={
          <>
            <DataRow icon="event_upcoming" label={text.pendingInstallments} value={formatNumber(entry.pendingInstallments)} />
            <DataRow icon="money_bag" label={text.pendingBalance} value={formatMoney(entry.pendingBalance)} />
          </>
        }
      />
    );
  }

  const hasDetails = Boolean(entry.reason || entry.comments);
  return (
    <MovementCard
      icon="money_off"
      tone="neutral"
      title={text.missed}
      subtitle={date}
      amount={formatMoney(0)}
      expanded={expanded}
      onPress={hasDetails ? toggle : undefined}
      accessibilityLabel={hasDetails ? text.expand(`${text.missed}, ${date}`) : `${text.missed}, ${date}`}
      details={
        hasDetails ? (
          <>
            {entry.reason ? <DataText label={text.reason} value={entry.reason} /> : null}
            {entry.comments ? <DataText label={text.comments} value={entry.comments} /> : null}
          </>
        ) : undefined
      }
    />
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
    header: {
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
      paddingBottom: 0,
    },
    body: {
      flex: 1,
    },
    content: {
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
    progress: {
      gap: theme.spacing.sm,
      padding: theme.spacing.sm2,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surface.default,
    },
    progressLabels: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    end: {
      alignItems: "flex-end",
    },
    rows: {
      gap: theme.spacing.sm,
    },
    separator: {
      height: theme.spacing.sm,
    },
  }),
);
