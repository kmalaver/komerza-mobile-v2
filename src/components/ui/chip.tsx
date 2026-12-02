import { Pressable, StyleSheet } from "react-native";

import { haptics } from "@/shared/haptics";
import { themed } from "@/shared/theme";

import { Icon } from "./icon";
import { Text } from "./text";

export type ChipProps = {
  label: string;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  /** Shown after the label, e.g. how many items the filter keeps. */
  count?: number;
};

/** Toggleable filter pill. Several can be on at once; lay them out in a wrapping row. */
export function Chip({ label, selected, onSelectedChange, count }: ChipProps) {
  const text = count === undefined ? label : `${label} (${count})`;
  return (
    <Pressable
      role="checkbox"
      accessibilityLabel={text}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptics.selection();
        onSelectedChange(!selected);
      }}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}
    >
      {selected && <Icon name="check" size="xs" color="default" />}
      <Text variant="bodyMedium" weight={selected ? "semibold" : "regular"} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    chip: {
      minHeight: theme.sizes.control.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm2,
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.contrast,
      backgroundColor: theme.colors.surface.white,
    },
    selected: {
      borderColor: theme.colors.border.brand,
      backgroundColor: theme.colors.state.successSubtle,
    },
    pressed: {
      backgroundColor: theme.colors.state.press,
    },
  }),
);
