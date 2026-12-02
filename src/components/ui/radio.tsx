import { Pressable, StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Text } from "./text";

/** Figma radio circle, used only here. */
const CIRCLE_SIZE = 18;

export type RadioProps = {
  label: string;
  selected: boolean;
  /** Omit to show the choice read-only. */
  onPress?: () => void;
  disabled?: boolean;
};

/** Radio button with its label (Figma "Radio" / "radio text"). */
export function Radio({ label, selected, onPress, disabled = false }: RadioProps) {
  const inactive = disabled || onPress === undefined;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      role="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled: inactive }}
      style={[styles.row, disabled && styles.disabled]}
    >
      <View style={[styles.circle, selected && styles.circleSelected]}>
        {selected && <View style={styles.dot} />}
      </View>
      <Text variant="bodyMedium">{label}</Text>
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    disabled: {
      opacity: theme.opacity.disabled,
    },
    circle: {
      width: CIRCLE_SIZE,
      height: CIRCLE_SIZE,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.strong,
      backgroundColor: theme.colors.surface.white,
    },
    circleSelected: {
      borderColor: theme.colors.text.headings,
      backgroundColor: theme.colors.text.headings,
    },
    dot: {
      width: theme.spacing.sm,
      height: theme.spacing.sm,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.brand.lightGreen,
    },
  }),
);
