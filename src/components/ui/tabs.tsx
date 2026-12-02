import * as Haptics from "expo-haptics";
import { Pressable, ScrollView, StyleSheet } from "react-native";

import { themed } from "@/shared/theme";

import { Text } from "./text";

/** Figma tab metrics, used only here. */
const TAB_MIN_HEIGHT = 56;
const INDICATOR_WIDTH = 4;

export type TabItem<T extends string> = { id: T; label: string };

export type TabsProps<T extends string> = {
  items: readonly TabItem<T>[];
  value: T;
  onValueChange: (value: T) => void;
};

/**
 * Underlined tabs that scroll sideways when they don't fit (Figma "tabs"):
 * the selected one is bold with a yellow bar. Single choice, like a filter.
 */
export function Tabs<T extends string>({ items, value, onValueChange }: TabsProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      role="tablist"
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <Pressable
            key={item.id}
            role="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync();
              onValueChange(item.id);
            }}
            style={({ pressed }) => [styles.tab, selected && styles.selected, pressed && styles.pressed]}
          >
            <Text variant="bodyLarge" weight={selected ? "bold" : "regular"} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    scroll: {
      flexGrow: 0,
    },
    row: {
      flexGrow: 1,
    },
    tab: {
      flexGrow: 1,
      minHeight: TAB_MIN_HEIGHT,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderTopLeftRadius: theme.radius.sm,
      borderTopRightRadius: theme.radius.sm,
      borderBottomWidth: theme.sizes.border.thin,
      borderBottomColor: theme.colors.border.contrast,
    },
    selected: {
      borderBottomWidth: INDICATOR_WIDTH,
      borderBottomColor: theme.colors.border.warning,
      backgroundColor: theme.colors.surface.glass,
    },
    pressed: {
      backgroundColor: theme.colors.state.hover,
    },
  }),
);
