import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { themed } from "@/shared/theme";

export type CardProps = {
  children: ReactNode;
  /** Makes the whole card pressable. */
  onPress?: () => void;
  /** default: 16px padding; none: content draws its own (lists, images). */
  padding?: "default" | "none";
  accessibilityLabel?: string;
  /** Layout only (margins, flex, gap): the look comes from the theme. */
  style?: StyleProp<ViewStyle>;
};

/** White rounded surface with the elevation-1 shadow (Figma containers). */
export function Card({ children, onPress, padding = "default", accessibilityLabel, style }: CardProps) {
  const cardStyle = [styles.card, padding === "default" && styles.padded, style];

  if (onPress === undefined) {
    return <View style={cardStyle}>{children}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.white,
      boxShadow: theme.shadows.elevation1,
    },
    padded: {
      padding: theme.spacing.md,
    },
    pressed: {
      backgroundColor: theme.colors.state.hover,
    },
  }),
);
