import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import { ActionBar, ActionBarLink } from "@/components/ui/action-bar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { confirm } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Divider } from "@/components/ui/divider";
import { ProgressBar, type ProgressBarProps } from "@/components/ui/progress-bar";
import { Text } from "@/components/ui/text";
import { showToast } from "@/components/ui/toast";
import { DownloadProgress } from "@/features/sync/download-progress";
import { ApiError } from "@/shared/api/api-error";
import { haptics } from "@/shared/haptics";
import { useT, type Messages } from "@/shared/i18n";
import { formatDateTime, formatMoney, formatNumber } from "@/shared/i18n/format";
import { useIsOnline } from "@/shared/network";
import { theme, themed } from "@/shared/theme";

import { closeBlockers, sumTotals, type CloseBlocker } from "./cash.logic";
import { hasPendingChanges, useCashCloseSummary, useCloseCash } from "./cash.queries";
import type { CashCloseSummary, CountTotal, MovementTypeTotal } from "./cash.types";
import { PendingChangesError } from "@/features/sync/pending-changes";

/** Figma "totales caja": the count column is 24 wide. */
const COUNT_WIDTH = 24;

function blockerText(blocker: CloseBlocker, t: Messages) {
  if (blocker.kind === "visits") return t.cash.close.visits(blocker.actual, blocker.expected);
  if (blocker.kind === "expenseRequests") return t.cash.close.expenseRequests(blocker.count);
  return t.cash.close.loanApplications(blocker.count);
}

/**
 * Close cash (Figma "Cerrar caja", legacy close_cash): the cash's summary,
 * then close. As in the legacy app it refuses while loans are unvisited or
 * requests wait for the office, and asks to confirm with the current cash.
 * Online only, with nothing pending to upload. After the server confirms, it
 * waits for the cash row to leave the device; the guard then moves to
 * /unlock, which shows the cash-closed dialog.
 */
export function CloseCashScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { mutate: closeCash, isPending, isSuccess, error } = useCloseCash();
  const { data: summary, dataUpdatedAt, isError, refetch } = useCashCloseSummary();
  // Shown after a refused try; the list stays live, so fixed items drop off.
  const [triedBlocked, setTriedBlocked] = useState(false);
  // Refused before confirming: local changes not uploaded yet.
  const [hasPending, setHasPending] = useState(false);

  if (isSuccess) {
    return <DownloadProgress title={t.cash.closing.title} message={t.cash.closing.message} />;
  }
  if (!summary && isError) {
    return (
      <View style={styles.loading}>
        <EmptyState
          icon="warning"
          title={t.cash.close.loadError}
          action={{ label: t.cash.close.retry, onPress: () => refetch() }}
        />
      </View>
    );
  }
  if (!summary) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }

  const blockers = closeBlockers(summary);
  let errorText: string | null = null;
  if (hasPending || error instanceof PendingChangesError) errorText = t.cash.close.pendingChanges;
  else if (error instanceof ApiError && error.message) errorText = error.message;
  else if (error) errorText = t.common.errors.generic;

  async function handleClose(current: CashCloseSummary) {
    if (closeBlockers(current).length > 0) {
      setTriedBlocked(true);
      haptics.warning();
      return;
    }
    // Legacy order: pending uploads refuse before asking (the mutation checks again).
    const pending = await hasPendingChanges();
    setHasPending(pending);
    if (pending) {
      haptics.warning();
      return;
    }
    const answer = await confirm({
      title: t.cash.close.confirmTitle,
      description: t.cash.close.confirmMessage(formatMoney(current.currentAmount)),
      confirmLabel: t.cash.close.confirmAction,
    });
    if (answer !== "confirm") return;
    closeCash(undefined, {
      onSuccess: () => {
        haptics.success();
        showToast(t.cash.close.done);
      },
      // Pending uploads: the user can fix it by waiting, so a warning, not an error.
      onError: (closeError) => (closeError instanceof PendingChangesError ? haptics.warning() : haptics.error()),
    });
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Summary summary={summary} updatedAt={dataUpdatedAt} t={t} />
        {triedBlocked && blockers.length > 0 && (
          <View style={styles.messages} role="alert">
            <Text color="error" weight="semibold">
              {t.cash.close.blockedTitle}
            </Text>
            {blockers.map((blocker) => (
              <Text key={blocker.kind} color="error">
                {`- ${blockerText(blocker, t)}`}
              </Text>
            ))}
          </View>
        )}
        {!isOnline && (
          <Text color="muted" align="center">
            {t.common.errors.requiresConnection}
          </Text>
        )}
        {errorText && (
          <Text color="error" align="center" role="alert">
            {errorText}
          </Text>
        )}
      </ScrollView>
      <ActionBar>
        <Button
          label={t.cash.close.confirm}
          loading={isPending}
          disabled={!isOnline}
          onPress={() => handleClose(summary)}
          fullWidth
        />
        <ActionBarLink label={t.common.actions.cancel} disabled={isPending} onPress={() => router.back()} />
      </ActionBar>
    </View>
  );
}

/** The figures, top to bottom as in Figma, plus the legacy pending-review counts. */
function Summary({ summary, updatedAt, t }: { summary: CashCloseSummary; updatedAt: number; t: Messages }) {
  const text = t.cash.close.summary;
  const visits = summary.expectedVisits > 0 ? summary.actualVisits / summary.expectedVisits : 0;

  return (
    <>
      <View style={styles.hero}>
        <Text variant="h3" weight="light" color="default">
          {text.currentCash}
        </Text>
        <Text variant="h2" weight="bold" color="success">
          {formatMoney(summary.currentAmount)}
        </Text>
        <Text color="muted">{text.initialCash(formatMoney(summary.initialAmount))}</Text>
        <Text variant="bodySmall" color="muted">
          {formatDateTime(new Date(updatedAt))}
        </Text>
      </View>
      <View style={styles.stats}>
        <Stat
          value={`${formatNumber(summary.progress * 100, 0)}%`}
          label={text.collectedPercent}
          progress={summary.progress}
          tone="blue"
        />
        <Stat
          value={`${summary.actualVisits}/${summary.expectedVisits}`}
          label={text.visitedCustomers}
          progress={visits}
          tone="yellow"
        />
      </View>
      <Card style={styles.card}>
        <View style={styles.group}>
          <TotalRow
            label={text.loansTotal}
            total={sumTotals([summary.newLoans, summary.renewedLoans])}
            strong
          />
          <TotalRow label={text.newLoans} total={summary.newLoans} />
          <TotalRow label={text.renewedLoans} total={summary.renewedLoans} />
        </View>
        <Divider />
        <View style={styles.group}>
          <TotalRow label={text.collectedTotal} amount={summary.collectedAmount} strong />
          <TotalRow label={text.cash} amount={summary.collectedCash} />
          <TotalRow label={text.electronic} amount={summary.collectedElectronic} />
          <TotalRow label={text.extra} amount={summary.collectedExtra} />
        </View>
      </Card>
      <Text variant="bodyLarge" role="heading">
        {text.movements}
      </Text>
      <Card style={styles.card}>
        <MovementGroup label={text.incomesTotal} lines={summary.incomes} />
        <Divider />
        <MovementGroup label={text.outcomesTotal} lines={summary.outcomes} />
      </Card>
      <Text variant="bodyLarge" role="heading">
        {text.pending}
      </Text>
      <Card style={styles.group}>
        <TotalRow label={text.loanApplications} count={summary.pendingLoanApplications} />
        <TotalRow label={text.expenseRequests} count={summary.pendingExpenseRequests} />
      </Card>
    </>
  );
}

function Stat({
  value,
  label,
  progress,
  tone,
}: {
  value: string;
  label: string;
  progress: number;
  tone: ProgressBarProps["tone"];
}) {
  return (
    <View style={styles.stat}>
      <View style={styles.statText}>
        <Text variant="h3" weight="light" color="default">
          {value}
        </Text>
        <Text variant="bodySmall" weight="bold" style={styles.statLabel}>
          {label}
        </Text>
      </View>
      <ProgressBar value={progress} tone={tone} accessibilityLabel={`${label} ${value}`} />
    </View>
  );
}

function MovementGroup({ label, lines }: { label: string; lines: MovementTypeTotal[] }) {
  return (
    <View style={styles.group}>
      <TotalRow label={label} total={sumTotals(lines)} strong />
      {lines.map((line) => (
        <TotalRow key={line.id} label={line.name} total={line} />
      ))}
    </View>
  );
}

/** Figma "totales caja": label, count and amount; `strong` for a group's total. */
function TotalRow({
  label,
  total,
  amount,
  count,
  strong = false,
}: {
  label: string;
  /** Count and amount. */
  total?: CountTotal;
  /** Amount only. */
  amount?: number;
  /** Count only. */
  count?: number;
  strong?: boolean;
}) {
  const variant = strong ? "bodyLarge" : "bodyMedium";
  const weight = strong ? "bold" : "regular";
  const shownCount = total?.count ?? count;
  const shownAmount = total?.amount ?? amount;
  return (
    <View style={styles.row}>
      <Text variant={variant} weight={weight} style={styles.rowLabel}>
        {label}
      </Text>
      {shownCount !== undefined && (
        <Text variant={variant} weight={weight} style={styles.rowCount}>
          {shownCount}
        </Text>
      )}
      {shownAmount !== undefined && (
        <Text variant={variant} weight={weight} align="right">
          {formatMoney(shownAmount)}
        </Text>
      )}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    loading: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surface.default,
    },
    content: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    hero: {
      alignItems: "center",
    },
    stats: {
      flexDirection: "row",
      gap: theme.spacing.md,
      paddingTop: theme.spacing.md,
    },
    stat: {
      flex: 1,
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.glass,
    },
    statText: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    statLabel: {
      flex: 1,
    },
    card: {
      gap: theme.spacing.md,
    },
    group: {
      gap: theme.spacing.sm,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    rowLabel: {
      flex: 1,
    },
    rowCount: {
      width: COUNT_WIDTH,
    },
    messages: {
      gap: theme.spacing.xs,
    },
  }),
);
