import { Pressable, StyleSheet, View } from "react-native";

import { haptics } from "@/shared/haptics";
import { themed } from "@/shared/theme";

import { Text } from "./text";

export type SelectionButtonsProps<T extends string> = {
  options: readonly { id: T; label: string }[];
  value: T;
  onValueChange: (value: T) => void;
};

/** A few exclusive choices in one row, equal width (Figma "selection-button" in a row). One is always picked. */
export function SelectionButtons<T extends string>({ options, value, onValueChange }: SelectionButtonsProps<T>) {
  return (
    <View style={styles.row} role="radiogroup">
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            role="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onValueChange(option.id);
            }}
            style={({ pressed }) => [styles.button, selected && styles.selected, pressed && !selected && styles.pressed]}
          >
            <Text variant="bodyMedium" weight={selected ? "semibold" : "regular"} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      gap: theme.spacing.sm,
    },
    button: {
      flex: 1,
      minWidth: theme.sizes.control.md * 2,
      height: theme.sizes.control.md,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.sm,
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.contrast,
      backgroundColor: theme.colors.surface.white,
    },
    selected: {
      borderColor: theme.colors.border.inverse,
      backgroundColor: theme.colors.state.active,
    },
    pressed: {
      backgroundColor: theme.colors.state.press,
    },
  }),
);
