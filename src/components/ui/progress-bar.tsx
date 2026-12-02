import { StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

export type ProgressBarProps = {
  /** 0–1; clamped. */
  value: number;
  accessibilityLabel: string;
};

/** Rounded track with a mint fill (Figma "progress-bar"). */
export function ProgressBar({ value, accessibilityLabel }: ProgressBarProps) {
  const ratio = Math.min(1, Math.max(0, value));
  return (
    <View
      style={styles.track}
      role="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
    >
      <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    track: {
      height: theme.sizes.progressBar,
      overflow: "hidden",
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.surface.strong,
    },
    fill: {
      height: "100%",
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.state.active,
    },
  }),
);
