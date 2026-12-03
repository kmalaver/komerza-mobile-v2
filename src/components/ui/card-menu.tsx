import { Pressable, StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export type CardMenuProps = {
  icon: IconName;
  label: string;
  /** Optional so it can sit in `<Link asChild>`, which supplies it. */
  onPress?: () => void;
};

/** Outlined row that opens a screen: icon, label and chevron (Figma "Card menu"). */
export function CardMenu({ icon, label, onPress }: CardMenuProps) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.leading}>
        <Icon name={icon} size="md" color="contrast" />
        <Text variant="bodyMedium" weight="semibold">
          {label}
        </Text>
      </View>
      <Icon name="chevron_right" size="sm" />
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: theme.spacing.md,
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.contrast,
      backgroundColor: theme.colors.surface.white,
    },
    pressed: {
      backgroundColor: theme.colors.state.press,
    },
    leading: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
    },
  }),
);
