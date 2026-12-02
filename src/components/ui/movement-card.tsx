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
  /** Already formatted. */
  date: string;
  /** Status tag above the amount, e.g. a review status. */
  tag?: TagProps;
  /** Optional so it can sit in `<Link asChild>`, which supplies it. */
  onPress?: () => void;
  accessibilityLabel: string;
};

/** Row of a movement list (Figma "movement-card"): direction, type, amount, date and a view icon. */
export function MovementCard({
  icon,
  tone,
  title,
  subtitle,
  amount,
  date,
  tag,
  onPress,
  accessibilityLabel,
}: MovementCardProps) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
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
        {tag === undefined && (
          <Text variant="bodySmall" color="muted" numberOfLines={1}>
            {date}
          </Text>
        )}
      </View>
      <Icon name="visibility" size="md" color="contrast" />
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm2,
      padding: theme.spacing.sm2,
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.default,
      backgroundColor: theme.colors.surface.default,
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
