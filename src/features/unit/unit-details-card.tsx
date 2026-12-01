import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useCurrentCash } from "@/features/cash/cash.queries";
import { useT } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

import { useUnit } from "./unit.queries";

const MISSING = "--";

/**
 * Collapsible "Detalle de la unidad" card of the login (Figma simple-card):
 * unit number, open cash number, loan and daily expense limits. Open by
 * default; the user can fold it.
 */
export function UnitDetailsCard() {
  const t = useT();
  const [isExpanded, setIsExpanded] = useState(true);
  const { data: unit } = useUnit();
  const { data: cash } = useCurrentCash();

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setIsExpanded((expanded) => !expanded)}
        role="button"
        accessibilityState={{ expanded: isExpanded }}
        style={styles.header}
      >
        <Text weight="semibold" style={styles.fill}>
          {t.access.unit.title}
        </Text>
        <Icon name={isExpanded ? "keyboard_arrow_up" : "keyboard_arrow_down"} size="md" color="default" />
      </Pressable>
      {isExpanded && (
        <>
          <View style={styles.row}>
            <Value label={t.access.unit.number} value={unit?.unitNumber?.toUpperCase() || "-"} />
            <Value label={t.access.unit.cashNumber} value={cash?.cashNumber?.toString() ?? MISSING} end />
          </View>
          <View style={styles.row}>
            <Value label={t.access.unit.loanLimit} value={money(unit?.loanLimit)} />
            <Value label={t.access.unit.expenseLimit} value={money(unit?.dailyExpenseLimit)} end />
          </View>
        </>
      )}
    </View>
  );
}

function money(amount: number | null | undefined) {
  return amount == null ? MISSING : formatMoney(amount);
}

/** Label over value; the right column is right-aligned and bold (Figma). */
function Value({ label, value, end = false }: { label: string; value: string; end?: boolean }) {
  const align = end ? "right" : "left";
  return (
    <View style={styles.fill}>
      <Text align={align}>{label}</Text>
      <Text align={align} weight={end ? "bold" : "semibold"}>
        {value}
      </Text>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surface.white,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    row: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
    fill: {
      flex: 1,
      gap: theme.spacing.xs,
    },
  }),
);
