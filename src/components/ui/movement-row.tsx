import { StyleSheet, View } from "react-native";

import { themed, type IconColor, type TextColor } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { Text } from "./text";

/** Figma: 2px between title and subtitle (no spacing token). */
const TEXT_GAP = 2;

export type MovementRowTone = "default" | "success" | "error" | "info";

export type MovementRowProps = {
  icon: IconName;
  /** Colors the icon and the amount. */
  tone?: MovementRowTone;
  title: string;
  subtitle?: string;
  /** Already formatted; left out when there's no amount. */
  amount?: string;
  /** Already formatted; shown under the amount. */
  date?: string;
};

const ICON_COLOR: Record<MovementRowTone, IconColor> = {
  default: "muted",
  success: "success",
  error: "error",
  info: "info",
};

const AMOUNT_COLOR: Record<MovementRowTone, TextColor> = {
  default: "default",
  success: "success",
  error: "error",
  info: "info",
};

/** Compact, read-only line of a recent-activity list (Figma "movement"). */
export function MovementRow({ icon, tone = "default", title, subtitle, amount, date }: MovementRowProps) {
  return (
    <View style={styles.row} accessible>
      <View style={styles.info}>
        <Icon name={icon} size="md" color={ICON_COLOR[tone]} />
        <View style={styles.texts}>
          <Text variant="bodyMedium" weight="bold" numberOfLines={1}>
            {title}
          </Text>
          {subtitle !== undefined && (
            <Text variant="bodyMedium" color="muted" numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.value}>
        {amount !== undefined && (
          <Text variant="bodyLarge" weight="semibold" color={AMOUNT_COLOR[tone]}>
            {amount}
          </Text>
        )}
        {date !== undefined && (
          <Text variant="bodyXSmall" color="muted">
            {date}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.sm,
      borderBottomWidth: theme.sizes.border.thin,
      borderBottomColor: theme.colors.border.default,
    },
    info: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    texts: {
      flex: 1,
      gap: TEXT_GAP,
    },
    value: {
      alignItems: "flex-end",
    },
  }),
);
