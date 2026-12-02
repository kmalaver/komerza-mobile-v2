import { StyleSheet, View } from "react-native";

import { themed, type IconColor } from "@/shared/theme";

import { Icon, type IconName } from "./icon";

export type IconStateTone = "success" | "error" | "neutral" | "info" | "warning";

export type IconStateProps = {
  icon: IconName;
  tone?: IconStateTone;
  /** md: 32px tile (movements); sm: 24px tile (semaphore chips in data rows). */
  size?: "sm" | "md";
  accessibilityLabel?: string;
};

const ICON_COLOR: Record<IconStateTone, IconColor> = {
  success: "contrast",
  error: "error",
  neutral: "default",
  info: "info",
  warning: "default",
};

/**
 * Tinted tile with an icon (Figma "icon-state"), e.g. a movement's direction
 * or a loan's semaphore (info = ahead, success = on time, warning = falling
 * behind, error = overdue).
 */
export function IconState({ icon, tone = "neutral", size = "md", accessibilityLabel }: IconStateProps) {
  return (
    <View style={[styles.tile, size === "sm" ? styles.small : styles.medium, toneStyles[tone]]}>
      <Icon
        name={icon}
        size={size === "sm" ? "sm" : "md"}
        color={ICON_COLOR[tone]}
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    tile: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.sm,
    },
    medium: {
      width: theme.sizes.icon.lg,
      height: theme.sizes.icon.lg,
    },
    small: {
      width: theme.sizes.icon.md,
      height: theme.sizes.icon.md,
    },
  }),
);

const toneStyles = themed((theme) =>
  StyleSheet.create({
    success: { backgroundColor: theme.colors.state.success },
    error: { backgroundColor: theme.colors.state.error },
    neutral: { backgroundColor: theme.colors.surface.subtle },
    info: { backgroundColor: theme.colors.state.info },
    warning: { backgroundColor: theme.colors.state.warning },
  }),
);
