import { LegendList } from "@legendapp/list/react-native";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { DataText, EmptyState, Icon, Input, MovementCard, PhotoStrip, Tabs, Tag, Text } from "@/components/ui";
import { Sheet } from "@/components/ui/sheet";
import { useT, type Messages } from "@/shared/i18n";
import { formatDate, formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

import { CATEGORY_LOOK, statusTag } from "./movement-look";
import { filterMovements } from "./operations.logic";
import { useExpenseRequest, useExpenseRequests } from "./operations.queries";
import type { ExpenseRequestListItem } from "./operations.repository";

type Section = "presales" | "expenseRequests";

const ROW_HEIGHT = 80;

/**
 * Requests waiting for the office (Figma "Pendientes de aprobación"). Only
 * expense requests for now; loan applications join when presales are built.
 * The office's verdict arrives by sync, so the status updates on its own.
 */
export function ApprovalsScreen() {
  const t = useT();
  const text = t.operations.approvals;
  const [section, setSection] = useState<Section>("expenseRequests");
  const tabs = [
    { id: "presales" as const, label: text.presales },
    { id: "expenseRequests" as const, label: text.expenseRequests },
  ];

  return (
    <View style={styles.screen}>
      <View style={styles.tabs}>
        <Tabs items={tabs} value={section} onValueChange={setSection} />
      </View>
      {section === "expenseRequests" ? (
        <ExpenseRequestList />
      ) : (
        <EmptyState icon="history_toggle_off" title={text.presalesEmpty} />
      )}
    </View>
  );
}

function ExpenseRequestList() {
  const t = useT();
  const text = t.operations;
  const requests = useExpenseRequests();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = filterMovements(requests.data ?? [], {
    search,
    category: "all",
    categoryLabel: (category) => text.category[category],
  });

  return (
    <>
      <LegendList
        data={requests.isPending || requests.isError ? [] : visible}
        keyExtractor={(request) => request.id}
        estimatedItemSize={ROW_HEIGHT}
        recycleItems
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.list}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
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
          </View>
        }
        renderItem={({ item }) => <RequestRow request={item} t={t} onPress={() => setSelectedId(item.id)} />}
        ListEmptyComponent={
          requests.isPending ? (
            <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />
          ) : requests.isError ? (
            <EmptyState
              icon="warning"
              title={text.approvals.loadError}
              action={{ label: text.retry, onPress: () => requests.refetch() }}
            />
          ) : (requests.data ?? []).length === 0 ? (
            <EmptyState title={text.approvals.empty} message={text.approvals.emptyHint} />
          ) : (
            <EmptyState icon="search" title={text.noResults} />
          )
        }
      />
      <Sheet isPresented={selectedId !== null} onDismiss={() => setSelectedId(null)} title={text.approvals.sheetTitle}>
        {selectedId !== null && <RequestDetail id={selectedId} />}
      </Sheet>
    </>
  );
}

function RequestRow({ request, t, onPress }: { request: ExpenseRequestListItem; t: Messages; onPress: () => void }) {
  const category = t.operations.category[request.category];
  const amount = formatMoney(request.amount);
  const tag = statusTag(request.status, t);
  return (
    <MovementCard
      {...CATEGORY_LOOK[request.category]}
      title={category}
      subtitle={request.movementTypeName ?? undefined}
      amount={amount}
      date={formatDate(new Date(request.createdAt))}
      tag={tag}
      accessibilityLabel={t.operations.view(`${category} ${request.movementTypeName ?? ""} ${amount}, ${tag.label}`)}
      onPress={onPress}
    />
  );
}

/** Read-only: the server doesn't let the device change a request once sent. */
function RequestDetail({ id }: { id: string }) {
  const t = useT();
  const text = t.operations.detail;
  const { data: request, isPending } = useExpenseRequest(id);

  if (isPending) return <ActivityIndicator color={theme.colors.icon.muted} style={styles.loading} />;
  if (!request) return <EmptyState title={text.notFound} message={text.notFoundHint} />;

  return (
    <View style={styles.detail}>
      <View style={styles.pair}>
        <DataText label={text.type} value={t.operations.category[request.category]} style={styles.half} />
        <DataText label={text.amount} value={formatMoney(request.amount)} style={styles.half} />
      </View>
      <View style={styles.pair}>
        <DataText label={text.description} value={request.movementTypeName ?? "-"} style={styles.half} />
        <DataText label={t.operations.approvals.status} style={styles.half}>
          <Tag {...statusTag(request.status, t)} />
        </DataText>
      </View>
      {request.status === "rejected" && (
        <DataText label={t.operations.approvals.rejectReason} value={request.rejectReason || "-"} />
      )}
      <DataText label={text.comments} value={request.comments || "-"} />
      <DataText label={text.photos}>
        {request.files.length > 0 ? (
          <PhotoStrip uris={request.files.map((file) => file.uri)} />
        ) : (
          <Text variant="bodyLarge" weight="semibold">
            {text.noPhotos}
          </Text>
        )}
      </DataText>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    tabs: {
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.md,
    },
    list: {
      flex: 1,
    },
    content: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
    header: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
    },
    loading: {
      paddingVertical: theme.spacing.xl,
    },
    detail: {
      gap: theme.spacing.lg,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.lg,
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
