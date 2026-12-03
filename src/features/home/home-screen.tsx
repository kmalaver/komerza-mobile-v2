import { Link } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { HeaderActions } from "@/components/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { Logo } from "@/components/ui/logo";
import { MovementRow, type MovementRowTone } from "@/components/ui/movement-row";
import { Screen } from "@/components/ui/screen";
import { Shortcut } from "@/components/ui/shortcut";
import { Text } from "@/components/ui/text";
import { CashSummaryCard } from "@/features/cash/cash-summary-card";
import { useCashCloseCheck, useCashSummary } from "@/features/cash/cash.queries";
import { useAdvisor } from "@/features/settings/settings.queries";
import { useUnit } from "@/features/unit/unit.queries";
import { useT } from "@/shared/i18n";
import { formatDateTime, formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

import { useRecentActivity } from "./home.queries";
import type { ActivityItem, ActivityKind } from "./home.types";

const LOGO_HEIGHT = 32;

/** HOME-33: icon and tint per kind of activity. */
const ACTIVITY_LOOK: Record<ActivityKind, { icon: IconName; tone: MovementRowTone }> = {
  loan: { icon: "local_atm", tone: "default" },
  payment: { icon: "money_bag", tone: "success" },
  unpayment: { icon: "money_off", tone: "error" },
  expense: { icon: "arrow_downward", tone: "info" },
  withdrawal: { icon: "arrow_downward", tone: "info" },
  income: { icon: "arrow_upward", tone: "success" },
};

/**
 * Home tab (Figma "home"): greeting and unit, the open cash's amounts, the
 * main shortcuts and the cash's recent activity. All local data.
 */
export function HomeScreen() {
  const t = useT();
  const text = t.home;
  const advisor = useAdvisor();
  const unit = useUnit();
  const summary = useCashSummary();
  const closeCheck = useCashCloseCheck();
  const activity = useRecentActivity();

  // HOME-17: wait for the basics before drawing the page.
  const isLoading = advisor.isPending || unit.isPending || summary.isPending;
  const pendingApprovals = closeCheck.data
    ? closeCheck.data.pendingExpenseRequests + closeCheck.data.pendingLoanApplications
    : 0;

  return (
    <Screen scroll padded={false}>
      <View style={styles.top}>
        <View style={styles.header}>
          <Logo height={LOGO_HEIGHT} />
          <HeaderActions />
        </View>
        {isLoading ? (
          <ActivityIndicator color={theme.colors.icon.muted} />
        ) : (
          <>
            <View style={styles.welcome}>
              <Text variant="label" weight="bold" role="heading">
                {text.greeting(advisor.data?.firstName ?? "")}
              </Text>
              {unit.data?.unitNumber && (
                <View style={styles.unit}>
                  <Icon name="shopping_cart" size="xs" color="inverse" />
                  <Text variant="bodySmall" color="inverse" numberOfLines={1}>
                    {text.unit(unit.data.unitNumber, unit.data.name ?? "")}
                  </Text>
                </View>
              )}
            </View>
            {summary.data && <CashSummaryCard summary={summary.data} updatedAt={summary.dataUpdatedAt} />}
            <View style={styles.section}>
              <Text variant="bodyLarge" role="heading">
                {text.shortcuts.title}
              </Text>
              <View style={styles.shortcuts}>
                <Link href="/sales/select-customer" asChild>
                  <Shortcut icon="business_center" label={text.shortcuts.customers} />
                </Link>
                <Link href="/collections" asChild>
                  <Shortcut icon="money_bag" label={text.shortcuts.collections} />
                </Link>
                <Link href="/approvals" asChild>
                  <Shortcut
                    icon="check_circle"
                    label={text.shortcuts.approvals}
                    badge={pendingApprovals}
                    accessibilityHint={pendingApprovals > 0 ? text.shortcuts.pending(pendingApprovals) : undefined}
                  />
                </Link>
              </View>
            </View>
          </>
        )}
      </View>
      {!isLoading && <RecentActivity items={activity.data ?? []} />}
    </Screen>
  );
}

/** HOME-34..36: up to 5 lines, no tap action. */
function RecentActivity({ items }: { items: ActivityItem[] }) {
  const text = useT().home.activity;

  return (
    <View style={styles.activity}>
      <Text variant="bodyLarge" role="heading">
        {text.title}
      </Text>
      {items.length === 0 ? (
        <Text color="muted">{text.empty}</Text>
      ) : (
        // At most 5 lines: a plain map, not a list.
        items.map((item) => {
          const look = ACTIVITY_LOOK[item.kind];
          const label = text.kinds[item.kind];
          return (
            <MovementRow
              key={`${item.kind}-${item.id}`}
              icon={look.icon}
              tone={look.tone}
              title={item.customerName ?? item.movementTypeName ?? label}
              subtitle={label}
              amount={item.amount > 0 ? formatMoney(item.amount) : undefined}
              date={item.occurredAt ? formatDateTime(new Date(item.occurredAt), "short") : undefined}
            />
          );
        })
      )}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    top: {
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
    },
    welcome: {
      gap: theme.spacing.sm,
    },
    unit: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.contrast,
      backgroundColor: theme.colors.surface.muted,
    },
    section: {
      gap: theme.spacing.md,
    },
    shortcuts: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
    activity: {
      flexGrow: 1,
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface.white,
    },
  }),
);
