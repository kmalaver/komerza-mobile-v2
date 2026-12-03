import { StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

export type ProgressBarProps = {
  /** 0–1; clamped. */
  value: number;
  /** Fill color: mint by default; blue and yellow on the close-cash cards. */
  tone?: "brand" | "blue" | "yellow";
  accessibilityLabel: string;
};

/** Rounded track with a colored fill (Figma "progress-bar"). */
export function ProgressBar({ value, tone = "brand", accessibilityLabel }: ProgressBarProps) {
  const ratio = Math.min(1, Math.max(0, value));
  return (
    <View
      style={styles.track}
      role="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
    >
      <View style={[styles.fill, toneStyles[tone], { width: `${ratio * 100}%` }]} />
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
    },
  }),
);

const toneStyles = themed((theme) =>
  StyleSheet.create({
    brand: { backgroundColor: theme.colors.state.active },
    blue: { backgroundColor: theme.colors.brand.blue },
    yellow: { backgroundColor: theme.colors.brand.yellow },
  }),
);
