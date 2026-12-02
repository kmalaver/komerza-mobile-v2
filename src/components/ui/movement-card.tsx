import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { IconState, type IconStateTone } from "./icon-state";
import { Tag, type TagProps } from "./tag";
import { Text } from "./text";

export type MovementCardProps = {
  icon: IconName;
  tone: IconStateTone;
  title: string;
  subtitle?: string;
  /** Already formatted, e.g. "$ 75.000". */
  amount: string;
  /** Already formatted; shown under the amount. */
  date?: string;
  /** Status tag above the amount, e.g. a review status. */
  tag?: TagProps;
  /**
   * Expandable content (Figma's "content" slot, e.g. a payment's details):
   * shown under the row while `expanded`, with a chevron instead of the
   * view icon. The parent toggles `expanded` in `onPress`.
   */
  details?: ReactNode;
  expanded?: boolean;
  /** Optional so it can sit in `<Link asChild>`, which supplies it. */
  onPress?: () => void;
  accessibilityLabel: string;
};

/**
 * Row of a movement list (Figma "movement-card"): direction, type, amount,
 * date and a view icon; or, with `details`, an expandable row.
 */
export function MovementCard({
  icon,
  tone,
  title,
  subtitle,
  amount,
  date,
  tag,
  details,
  expanded = false,
  onPress,
  accessibilityLabel,
}: MovementCardProps) {
  const expandable = details !== undefined;
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={expandable ? { expanded } : undefined}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.row}>
      <IconState icon={icon} tone={tone} />
      <View style={styles.left}>
        <Text variant="bodyLarge" numberOfLines={1}>
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text variant="bodySmall" color="muted" numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      <View style={styles.right}>
        {tag !== undefined && <Tag {...tag} />}
        <Text variant="bodyLarge" weight="bold" numberOfLines={1}>
          {amount}
        </Text>
        {tag === undefined && date !== undefined && (
          <Text variant="bodySmall" color="muted" numberOfLines={1}>
            {date}
          </Text>
        )}
      </View>
      <Icon
        name={expandable ? (expanded ? "keyboard_arrow_up" : "keyboard_arrow_down") : "visibility"}
        size="md"
        color={expandable ? "default" : "contrast"}
      />
      </View>
      {expandable && expanded && <View style={styles.details}>{details}</View>}
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.md,
      padding: theme.spacing.sm2,
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.default,
      backgroundColor: theme.colors.surface.default,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm2,
    },
    details: {
      gap: theme.spacing.sm2,
    },
    pressed: {
      backgroundColor: theme.colors.state.press,
    },
    left: {
      flex: 1,
    },
    right: {
      flexShrink: 0,
      alignItems: "flex-end",
      gap: theme.spacing.xs,
    },
  }),
);
