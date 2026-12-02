import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export type DataRowProps = {
  label: string;
  /** Already formatted. */
  value: string;
  /** 16px icon in a small tile before the label. */
  icon?: IconName;
  /** Replaces the icon tile, e.g. a small `IconState`. */
  leading?: ReactNode;
  /** The row's total ("Valor del crédito"): bigger, bold value and no tile. */
  strong?: boolean;
};

/**
 * "Label ........ value" line of cards and detail views (the icon rows of
 * Figma "sell-card", loan details and history). Announced as one element.
 */
export function DataRow({ label, value, icon, leading, strong = false }: DataRowProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      {leading ??
        (icon !== undefined && (
          <View style={styles.tile}>
            <Icon name={icon} size="xs" color="default" />
          </View>
        ))}
      <Text variant="bodySmall" color={strong ? "default" : "muted"} style={styles.label}>
        {label}
      </Text>
      <Text variant={strong ? "bodyLarge" : "bodyMedium"} weight={strong ? "bold" : "regular"} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    tile: {
      padding: theme.spacing.xs,
      borderRadius: theme.radius.xs,
      backgroundColor: theme.colors.surface.white,
    },
    label: {
      flex: 1,
    },
  }),
);
