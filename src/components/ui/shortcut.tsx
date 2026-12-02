import { Pressable, StyleSheet } from "react-native";

import { themed } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export type ShortcutProps = {
  icon: IconName;
  label: string;
  /** Optional so it can sit in `<Link asChild>`, which supplies it. */
  onPress?: () => void;
  accessibilityHint?: string;
};

/** Square action tile with an icon over a label (Figma "app-shortcut"). Lay them out in a row with `flex: 1`. */
export function Shortcut({ icon, label, onPress, accessibilityHint }: ShortcutProps) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <Icon name={icon} size="md" color="contrast" />
      <Text variant="bodyMedium" weight="semibold" color="headings" numberOfLines={1}>
        {label}
      </Text>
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
  }),
);
