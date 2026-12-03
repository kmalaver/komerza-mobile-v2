import { Pressable, StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { CountBadge } from "./tag";
import { Text } from "./text";

export type ShortcutProps = {
  icon: IconName;
  label: string;
  /** Optional so it can sit in `<Link asChild>`, which supplies it. */
  onPress?: () => void;
  accessibilityHint?: string;
  /** Count in the top corner (e.g. pending approvals); hidden at 0. */
  badge?: number;
};

/** Square action tile with an icon over a label (Figma "app-shortcut"). Lay them out in a row with `flex: 1`. */
export function Shortcut({ icon, label, onPress, accessibilityHint, badge = 0 }: ShortcutProps) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <Icon name={icon} size="md" color="contrast" />
      <Text variant="bodyMedium" weight="semibold" color="headings" align="center" numberOfLines={2}>
        {label}
      </Text>
      {badge > 0 && (
        <View style={styles.badge}>
          <CountBadge count={badge} />
        </View>
      )}
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    tile: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.white,
      boxShadow: theme.shadows.elevation1,
    },
    pressed: {
      backgroundColor: theme.colors.state.hover,
    },
    badge: {
      position: "absolute",
      top: theme.spacing.sm,
      right: theme.spacing.sm,
    },
  }),
);
