import { StyleSheet, View } from "react-native";

import { themed, type IconColor } from "@/shared/theme";

import { Icon, type IconName } from "./icon";

export type IconStateTone = "success" | "error" | "neutral";

export type IconStateProps = {
  icon: IconName;
  tone?: IconStateTone;
  accessibilityLabel?: string;
};

const ICON_COLOR: Record<IconStateTone, IconColor> = {
  success: "contrast",
  error: "error",
  neutral: "default",
};

/** 32px tinted tile with an icon (Figma "icon-state"), e.g. a movement's direction. */
export function IconState({ icon, tone = "neutral", accessibilityLabel }: IconStateProps) {
  return (
    <View style={[styles.tile, toneStyles[tone]]}>
      <Icon name={icon} size="md" color={ICON_COLOR[tone]} accessibilityLabel={accessibilityLabel} />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    tile: {
      width: theme.sizes.icon.lg,
      height: theme.sizes.icon.lg,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.sm,
    },
  }),
);

const toneStyles = themed((theme) =>
  StyleSheet.create({
    success: { backgroundColor: theme.colors.state.success },
    error: { backgroundColor: theme.colors.state.error },
    neutral: { backgroundColor: theme.colors.surface.subtle },
  }),
);
