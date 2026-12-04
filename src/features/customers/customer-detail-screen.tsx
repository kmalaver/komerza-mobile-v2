import { LegendList } from "@legendapp/list/react-native";
import dayjs from "dayjs";
import { Link, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { ActionBar, Button, Card, DataText, EmptyState, IconButton, Tabs, Text, confirm, showToast } from "@/components/ui";
import { SaleCard } from "@/features/sales/sale-card";
import { customerCode } from "@/features/sales/sales.logic";
import { useCustomerHistory, useCustomerLoanState, useSalesUnit, type HistoryState } from "@/features/sales/sales.queries";
import { haptics } from "@/shared/haptics";
import { useT, type Messages } from "@/shared/i18n";
import { formatDate } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { documentTypeName } from "./customer-fields";
import { useCustomer, useDeleteReference, useDocumentTypes, useReferences } from "./customers.queries";
import type { Customer, Reference } from "./customers.types";

type Section = "details" | "references" | "history";

const ROW_HEIGHT = 96;

/**
 * One customer (Figma "Detalle del cliente"): details, references and the
 * loan history (CUST-60..68). Editing needs the unit's `can_edit_customer`.
 */
export function CustomerDetailScreen({ id }: { id: string }) {
  const t = useT();
  const text = t.customers.detail;
  const customer = useCustomer(id);
  const references = useReferences(id);
  const unit = useSalesUnit();
  const loanState = useCustomerLoanState(id);
  const documentTypes = useDocumentTypes();
  const { mutateAsync: deleteReference } = useDeleteReference();
  const [section, setSection] = useState<Section>("details");
  // the device's loans plus the older ones from the server (CUST-64), asked only on its tab
  const sales = useCustomerHistory(id, { enabled: section === "history" });
  const { refreshing, onRefresh } = useRefresh(() =>
    Promise.all([customer.refetch(), references.refetch(), sales.refetch(), loanState.refetch()]),
  );

  const historyFooter = (
    <HistoryFooter state={sales.state} onLoadMore={() => sales.loadMore()} onRetry={() => sales.refetch()} t={t} />
  );

  if (customer.isPending) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }
  if (customer.isError) {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState icon="warning" title={text.loadError} action={{ label: text.retry, onPress: () => customer.refetch() }} />
      </View>
    );
  }
  if (customer.data === null) {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState title={text.notFound} message={text.notFoundHint} action={{ label: text.back, onPress: () => router.back() }} />
      </View>
    );
  }

  const person = customer.data;
  const canEdit = unit.data?.canEditCustomer ?? false;
  const tabs = [
    { id: "details" as const, label: text.tabs.details },
    { id: "references" as const, label: text.tabs.references },
    { id: "history" as const, label: text.tabs.history },
  ];
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.icon.muted} />;

  async function remove(reference: Reference) {
    const answer = await confirm({
      title: t.customers.references.deleteTitle,
      description: t.customers.references.deleteMessage,
      confirmLabel: t.customers.references.delete,
    });
    if (answer !== "confirm") return;
    try {
      await deleteReference(reference.id);
      haptics.success();
      showToast(t.customers.toast.referenceDeleted);
    } catch (error) {
      console.error(error);
      haptics.error();
      showToast(t.customers.errors.deleteReferenceFailed);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text variant="h2" color="default" role="heading">
            {`${person.firstName} ${person.lastName}`.trim() || "-"}
          </Text>
          <Text variant="bodySmall" color="muted">
            {text.id(customerCode({ ...person, documentNumber: person.documentNumber || null }))}
          </Text>
        </View>
        <Tabs items={tabs} value={section} onValueChange={setSection} />
      </View>
      {section === "details" ? (
        <ScrollView style={styles.list} contentContainerStyle={styles.content} refreshControl={refreshControl}>
          <Details
            customer={person}
            documentLabel={documentTypeName(documentTypes.data?.find((type) => type.id === person.documentTypeId) ?? { code: null, name: text.document }, t)}
            t={t}
          />
        </ScrollView>
      ) : section === "references" ? (
        <LegendList
          data={references.data ?? []}
          keyExtractor={(reference) => reference.id}
          estimatedItemSize={ROW_HEIGHT}
          refreshControl={refreshControl}
          style={styles.list}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => (
            <ReferenceCard customerId={id} reference={item} canEdit={canEdit} onDelete={() => remove(item)} t={t} />
          )}
          ListEmptyComponent={
            references.isPending ? (
              <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />
            ) : (
              <EmptyState icon="group" title={t.customers.references.empty} />
            )
          }
        />
      ) : (
        <LegendList
          data={sales.items ?? []}
          keyExtractor={(sale) => sale.id}
          estimatedItemSize={ROW_HEIGHT}
          refreshControl={refreshControl}
          style={styles.list}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <SaleCard sale={item} t={t} showActions={false} />
            </View>
          )}
          ListEmptyComponent={
            sales.isPending ? (
              <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />
            ) : sales.state === "done" ? (
              <EmptyState icon="history_toggle_off" title={t.customers.history.empty} />
            ) : (
              historyFooter
            )
          }
          ListFooterComponent={sales.items?.length ? historyFooter : null}
        />
      )}
      <ActionBar tone="light">
        <Link href={{ pathname: "/customers/[id]/edit", params: { id } }} asChild>
          <Button label={text.edit} icon="edit" fullWidth disabled={!canEdit} />
        </Link>
        {section === "references" && (
          <Link href={{ pathname: "/customers/[id]/references/new", params: { id } }} asChild>
            <Button label={t.customers.references.add} icon="add" variant="secondary" fullWidth disabled={!canEdit} />
          </Link>
        )}
        {/* CUST-62: only without an active loan. */}
        {loanState.data !== undefined && !loanState.data.hasActiveSale && (
          <Link href={{ pathname: "/sales/new", params: { customerId: id } }} asChild>
            <Button label={text.newLoan} icon="autorenew" variant="secondary" fullWidth />
          </Link>
        )}
      </ActionBar>
    </View>
  );
}

/** CUST-60: each empty value shows "-". */
function Details({ customer, documentLabel, t }: { customer: Customer; documentLabel: string; t: Messages }) {
  const text = t.customers.detail;
  const fields: [string, string][] = [
    [text.name, `${customer.firstName} ${customer.lastName}`.trim()],
    [text.customerId, customer.consecutive === null ? "" : String(customer.consecutive)],
    [text.alias, customer.alias],
    [documentLabel, customer.documentNumber],
    [text.phone, customer.phoneNumber],
    [text.email, customer.email],
    [text.address, customer.address],
    [text.neighborhood, customer.neighborhood],
    [text.birthDate, customer.birthDate ? formatDate(dayjs(customer.birthDate).toDate()) : ""],
    [text.comments, customer.comments],
  ];
  return (
    <Card style={styles.details}>
      {fields.map(([label, value]) => (
        <DataText key={label} label={label} value={value || "-"} style={styles.field} />
      ))}
    </Card>
  );
}

/** CUST-68: name, a short id, phone; edit and delete need `can_edit_customer`. */
function ReferenceCard({
  customerId,
  reference,
  canEdit,
  onDelete,
  t,
}: {
  customerId: string;
  reference: Reference;
  canEdit: boolean;
  onDelete: () => void;
  t: Messages;
}) {
  const text = t.customers.references;
  return (
    <Card style={styles.reference}>
      <View style={styles.referenceText}>
        <Text variant="bodyMedium" weight="semibold">
          {reference.name}
        </Text>
        <Text variant="bodySmall" color="muted">
          {text.id(reference.id.slice(0, 8).toUpperCase())}
        </Text>
        {reference.phoneNumber !== "" && <Text variant="bodySmall">{reference.phoneNumber}</Text>}
      </View>
      <Link
        href={{ pathname: "/customers/[id]/references/[referenceId]", params: { id: customerId, referenceId: reference.id } }}
        asChild
      >
        <IconButton icon="edit" variant="gray" size="md" disabled={!canEdit} accessibilityLabel={text.edit(reference.name)} />
      </Link>
      <IconButton icon="delete" variant="gray" size="md" disabled={!canEdit} onPress={onDelete} accessibilityLabel={text.remove(reference.name)} />
    </Card>
  );
}

/** The server's older loans: loading, "Ver más", or why they can't show. */
function HistoryFooter({
  state,
  onLoadMore,
  onRetry,
  t,
}: {
  state: HistoryState;
  onLoadMore: () => void;
  onRetry: () => void;
  t: Messages;
}) {
  const text = t.customers.history;
  if (state === "loading") return <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />;
  if (state === "more") return <Button label={text.loadMore} variant="secondary" onPress={onLoadMore} />;
  if (state === "offline" || state === "error") {
    return (
      <EmptyState
        icon={state === "offline" ? "cloud_off" : "warning"}
        title={state === "offline" ? text.needsConnection : text.loadError}
        action={{ label: text.retry, onPress: onRetry }}
      />
    );
  }
  return null;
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
    list: {
      flex: 1,
    },
    content: {
      padding: theme.spacing.md,
    },
    header: {
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
      paddingBottom: 0,
    },
    details: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.lg,
    },
    field: {
      flexBasis: "45%",
      flexGrow: 1,
    },
    row: {
      paddingBottom: theme.spacing.sm,
    },
    reference: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    referenceText: {
      flex: 1,
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
  }),
);
